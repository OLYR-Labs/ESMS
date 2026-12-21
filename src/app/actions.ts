"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireManager, requireWorkspaceUser } from "@/lib/workspace";

function value(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}
function amount(form: FormData, key: string, required = true) {
  const raw = value(form, key);
  if (!raw && !required) return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Enter a valid value for ${key.replaceAll("_", " ")}.`);
  return n;
}
function required(form: FormData, key: string) {
  const v = value(form, key);
  if (!v) throw new Error(`Please enter ${key.replaceAll("_", " ")}.`);
  return v;
}
async function audit(client: { query: (sql: string, values?: unknown[]) => Promise<unknown> }, actor: string, action: string, type: string, id: string, details: object = {}) {
  await client.query(
    "insert into audit_logs (actor_id, action, entity_type, entity_id, details) values ($1,$2,$3,$4,$5::jsonb)",
    [actor, action, type, id, JSON.stringify(details)],
  );
}

export async function createProduct(form: FormData) {
  const user = await requireManager();
  const name = required(form, "name");
  const sku = value(form, "sku") || null;
  const productType = value(form, "product_type") || "finished";
  const unit = value(form, "unit") || "piece";
  const salePrice = amount(form, "sale_price", false);
  const costPrice = amount(form, "cost_price", false);
  const reorder = amount(form, "reorder_level", false);
  const result = await db.query(
    `insert into products (sku,name,product_type,unit,sale_price,cost_price,reorder_level)
     values ($1,$2,$3,$4,$5,$6,$7) returning id`,
    [sku,name,productType,unit,salePrice,costPrice,reorder],
  );
  await audit(db, user.id, "product.created", "product", result.rows[0].id, { name, sku });
  revalidatePath("/"); revalidatePath("/products"); revalidatePath("/inventory");
}

export async function createCustomer(form: FormData) {
  const user = await requireManager();
  const name = required(form, "name");
  const result = await db.query(
    `insert into customers (name,customer_type,phone,address,credit_limit,opening_balance,notes)
     values ($1,$2,$3,$4,$5,$6,$7) returning id`,
    [name,value(form,"customer_type") || "wholesale",value(form,"phone") || null,value(form,"address") || null,amount(form,"credit_limit",false),amount(form,"opening_balance",false),value(form,"notes") || null],
  );
  await audit(db,user.id,"customer.created","customer",result.rows[0].id,{name});
  revalidatePath("/customers"); revalidatePath("/");
}

export async function createSupplier(form: FormData) {
  const user = await requireManager();
  const name = required(form,"name");
  const result = await db.query(
    "insert into suppliers (name,contact_person,phone,address,notes) values ($1,$2,$3,$4,$5) returning id",
    [name,value(form,"contact_person") || null,value(form,"phone") || null,value(form,"address") || null,value(form,"notes") || null],
  );
  await audit(db,user.id,"supplier.created","supplier",result.rows[0].id,{name});
  revalidatePath("/suppliers");
}

export async function createExpense(form: FormData) {
  const user = await requireManager();
  const category = required(form,"category");
  const allowedCategories = ["Raw materials","Packaging","Wages & salaries","Transport & fuel","Vehicle maintenance","Utilities (electricity/water)","Rent","Repairs & maintenance","Equipment","Telephone & internet","Marketing & advertising","Office supplies","Bank charges","Taxes & licences","Meals & refreshments","Other"];
  if (!allowedCategories.includes(category)) throw new Error("Choose a valid expense category.");
  const description = required(form,"description");
  const amountValue = amount(form,"amount");
  if (amountValue <= 0) throw new Error("Expense must be greater than zero.");
  const paidTo = required(form,"paid_to");
  const expenseDate = value(form,"expense_date") || new Date().toISOString().slice(0,10);
  const paymentMethod = value(form,"payment_method") || "cash";
  if (!["cash","bank_transfer","card","other"].includes(paymentMethod)) throw new Error("Choose a valid payment method.");
  const referenceNumber = value(form,"reference_number") || null;
  const result = await db.query(
    `insert into expenses (expense_number,category,description,amount,expense_date,payment_method,notes,created_by,paid_to,reference_number)
     values ($1,$2,$3,$4,$5::date,$6,$7,$8,$9,$10) returning id`,
    [`EXP-${Date.now()}`,category,description,amountValue,expenseDate,paymentMethod,value(form,"notes") || null,user.id,paidTo,referenceNumber],
  );
  await audit(db,user.id,"expense.created","expense",result.rows[0].id,{amount:amountValue,category,paidTo,paymentMethod,referenceNumber});
  revalidatePath("/finance"); revalidatePath("/reports"); revalidatePath("/");
}

export async function adjustStock(form: FormData) {
  const user = await requireManager();
  const productId = required(form,"product_id");
  const qty = amount(form,"quantity");
  if (qty <= 0) throw new Error("Quantity must be greater than zero.");
  const direction = value(form,"direction") === "out" ? -1 : 1;
  const note = required(form,"notes");
  const client = await db.connect();
  try {
    await client.query("begin");
    const location = await client.query("select id from stock_locations where name='Main Warehouse' and is_active=true limit 1");
    if (!location.rowCount) throw new Error("Main Warehouse is missing. Apply the operational database migration.");
    const locationId = location.rows[0].id;
    const product = await client.query("select id,cost_price from products where id=$1 and is_active=true for update",[productId]);
    if (!product.rowCount) throw new Error("Select a valid active product.");
    await client.query("insert into inventory_balances (product_id,location_id,quantity) values ($1,$2,0) on conflict (product_id,location_id) do nothing",[productId,locationId]);
    const balance = await client.query("select quantity from inventory_balances where product_id=$1 and location_id=$2 for update",[productId,locationId]);
    const next = Number(balance.rows[0].quantity) + direction * qty;
    if (next < 0) throw new Error("This adjustment would make stock negative.");
    await client.query("update inventory_balances set quantity=$1,updated_at=now() where product_id=$2 and location_id=$3",[next,productId,locationId]);
    await client.query(
      "insert into stock_movements (product_id,location_id,movement_type,quantity,unit_cost,notes,created_by) values ($1,$2,$3,$4,$5,$6,$7)",
      [productId,locationId,direction > 0 ? "adjustment_in" : "adjustment_out",qty,product.rows[0].cost_price,note,user.id],
    );
    await audit(client,user.id,"stock.adjusted","product",productId,{quantity:qty,direction:direction > 0 ? "in" : "out",notes:note});
    await client.query("commit");
  } catch (error) { await client.query("rollback"); throw error; }
  finally { client.release(); }
  revalidatePath("/inventory"); revalidatePath("/"); revalidatePath("/products");
}

export async function createSale(form: FormData) {
  const user = await requireWorkspaceUser();
  const productId = required(form,"product_id");
  const quantity = Number(value(form,"quantity"));
  const customerMode = value(form,"customer_mode") || "store";
  const customerId = customerMode === "store" ? value(form,"customer_id") : "";
  const paymentMethod = value(form,"payment_method") || "cash";

  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Enter a valid sale quantity.");
  }
  if (!["store","walk_in"].includes(customerMode)) {
    throw new Error("Choose a valid customer type.");
  }
  if (customerMode === "store" && !customerId) {
    throw new Error("Select a registered store, or choose Walk-in customer.");
  }
  if (!["cash","bank_transfer","cheque","bill"].includes(paymentMethod)) {
    throw new Error("Choose a valid payment method.");
  }
  if (paymentMethod === "bill" && customerMode !== "store") {
    throw new Error("Bill sales must be assigned to a registered store.");
  }

  const client = await db.connect();
  try {
    await client.query("begin");
    const product = await client.query(
      "select id,name,sale_price,cost_price from products where id=$1 and product_type='finished' and is_active=true for update",
      [productId],
    );
    if (!product.rowCount) throw new Error("Choose a valid active finished product.");
    const unitPrice = Number(product.rows[0].sale_price);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new Error("Set a selling price for this product in Products before recording a sale.");
    }
    const total = Number((quantity * unitPrice).toFixed(2));
    const paid = paymentMethod === "bill" ? 0 : total;
    let saleType = "retail";
    let resolvedCustomerId: string | null = null;

    if (customerMode === "store") {
      const customer = await client.query(
        "select id,customer_type,credit_limit,opening_balance from customers where id=$1 and is_active=true for update",
        [customerId],
      );
      if (!customer.rowCount) throw new Error("Select a valid active store.");
      resolvedCustomerId = String(customer.rows[0].id);
      saleType = customer.rows[0].customer_type === "wholesale" ? "wholesale" : "retail";
      if (paymentMethod === "bill") {
        const due = await client.query(
          "select coalesce(sum(total-amount_paid),0)::text due from sales where customer_id=$1 and status='completed'",
          [resolvedCustomerId],
        );
        const newBalance = Number(customer.rows[0].opening_balance) + Number(due.rows[0].due) + total;
        const limit = Number(customer.rows[0].credit_limit);
        if (newBalance > limit) {
          throw new Error(`This bill would exceed the store's credit limit of LKR ${limit.toFixed(2)}.`);
        }
      }
    }

    const location = await client.query(
      "select id from stock_locations where name='Main Warehouse' and is_active=true limit 1",
    );
    if (!location.rowCount) throw new Error("Main Warehouse is missing.");
    const locationId = String(location.rows[0].id);
    await client.query(
      "insert into inventory_balances (product_id,location_id,quantity) values ($1,$2,0) on conflict (product_id,location_id) do nothing",
      [productId,locationId],
    );
    const balance = await client.query(
      "select quantity from inventory_balances where product_id=$1 and location_id=$2 for update",
      [productId,locationId],
    );
    const available = Number(balance.rows[0].quantity);
    if (available < quantity) {
      throw new Error(`Insufficient stock for ${product.rows[0].name}. Available: ${available}.`);
    }

    const invoice = `ES-${new Date().toISOString().slice(0,10).replaceAll("-","")}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;
    const sale = await client.query(
      `insert into sales (invoice_number,customer_id,sale_type,status,subtotal,discount,total,amount_paid,created_by)
       values ($1,$2,$3,'completed',$4,0,$4,$5,$6) returning id`,
      [invoice,resolvedCustomerId,saleType,total,paid,user.id],
    );
    await client.query(
      "insert into sale_items (sale_id,product_id,quantity,unit_price,unit_cost,line_total) values ($1,$2,$3,$4,$5,$6)",
      [sale.rows[0].id,productId,quantity,unitPrice,product.rows[0].cost_price,total],
    );
    await client.query(
      "update inventory_balances set quantity=quantity-$1,updated_at=now() where product_id=$2 and location_id=$3",
      [quantity,productId,locationId],
    );
    await client.query(
      "insert into stock_movements (product_id,location_id,movement_type,quantity,unit_cost,reference_type,reference_id,created_by) values ($1,$2,'sale',$3,$4,'sale',$5,$6)",
      [productId,locationId,quantity,product.rows[0].cost_price,sale.rows[0].id,user.id],
    );
    if (paid > 0) {
      await client.query(
        "insert into payments (payment_number,customer_id,sale_id,amount,method,received_by) values ($1,$2,$3,$4,$5,$6)",
        [`PAY-${Date.now()}`,resolvedCustomerId,sale.rows[0].id,paid,paymentMethod,user.id],
      );
    }
    await audit(client,user.id,"sale.completed","sale",sale.rows[0].id,{
      invoice,total,paid,lineCount:1,productId,quantity,unitPrice,paymentMethod,
      customerId:resolvedCustomerId,customerMode,
    });
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/");
  revalidatePath("/sales");
  revalidatePath("/inventory");
  revalidatePath("/customers");
  revalidatePath("/finance");
  revalidatePath("/reports");
}

export async function createProductionBatch(form: FormData) {
  const user = await requireManager();
  const productId = required(form,"product_id");
  const qty = amount(form,"quantity");
  if (qty <= 0) throw new Error("Production quantity must be greater than zero.");
  const client = await db.connect();
  try {
    await client.query("begin");
    const product = await client.query("select id,cost_price from products where id=$1 and product_type='finished' and is_active=true for update",[productId]);
    if (!product.rowCount) throw new Error("Choose an active finished product.");
    const recipe = await client.query("select id,batch_output from recipes where product_id=$1 and is_active=true",[productId]);
    if (!recipe.rowCount) throw new Error("Create an active recipe for this product before recording production.");
    const location = await client.query("select id from stock_locations where name='Main Warehouse' and is_active=true limit 1");
    if (!location.rowCount) throw new Error("Main Warehouse is missing.");
    const locationId = location.rows[0].id;
    const batchNumber = `PRD-${Date.now()}`;
    const batch = await client.query(
      `insert into production_batches (batch_number,product_id,location_id,planned_quantity,produced_quantity,status,created_by,completed_at)
       values ($1,$2,$3,$4,$4,'completed',$5,now()) returning id`,
      [batchNumber,productId,locationId,qty,user.id],
    );
    const ingredients = await client.query(
      `select ri.ingredient_id,ri.quantity,r.batch_output,p.cost_price,p.name
       from recipe_items ri join recipes r on r.id=ri.recipe_id join products p on p.id=ri.ingredient_id
       where r.id=$1 order by ri.ingredient_id for update of p`,[recipe.rows[0].id],
    );
    if (!ingredients.rowCount) throw new Error("This recipe has no ingredients.");
    let totalCost = 0;
    for (const item of ingredients.rows) {
      const used = Number(item.quantity) * qty / Number(item.batch_output);
      await client.query("insert into inventory_balances (product_id,location_id,quantity) values ($1,$2,0) on conflict (product_id,location_id) do nothing",[item.ingredient_id,locationId]);
      const b = await client.query("select quantity from inventory_balances where product_id=$1 and location_id=$2 for update",[item.ingredient_id,locationId]);
      if (Number(b.rows[0].quantity) < used) throw new Error(`Insufficient ingredient stock: ${item.name}.`);
      await client.query("update inventory_balances set quantity=quantity-$1,updated_at=now() where product_id=$2 and location_id=$3",[used,item.ingredient_id,locationId]);
      await client.query("insert into production_consumption (batch_id,ingredient_id,quantity,unit_cost) values ($1,$2,$3,$4)",[batch.rows[0].id,item.ingredient_id,used,item.cost_price]);
      await client.query("insert into stock_movements (product_id,location_id,movement_type,quantity,unit_cost,reference_type,reference_id,created_by) values ($1,$2,'production_out',$3,$4,'production',$5,$6)",[item.ingredient_id,locationId,used,item.cost_price,batch.rows[0].id,user.id]);
      totalCost += used * Number(item.cost_price);
    }
    const unitCost = totalCost / qty;
    await client.query("update products set cost_price=$1 where id=$2",[unitCost,productId]);
    await client.query("insert into inventory_balances (product_id,location_id,quantity) values ($1,$2,$3) on conflict (product_id,location_id) do update set quantity=inventory_balances.quantity+excluded.quantity,updated_at=now()",[productId,locationId,qty]);
    await client.query("insert into stock_movements (product_id,location_id,movement_type,quantity,unit_cost,reference_type,reference_id,created_by) values ($1,$2,'production_in',$3,$4,'production',$5,$6)",[productId,locationId,qty,unitCost,batch.rows[0].id,user.id]);
    await audit(client,user.id,"production.completed","production_batch",batch.rows[0].id,{batchNumber,quantity:qty,totalCost});
    await client.query("commit");
  } catch (error) { await client.query("rollback"); throw error; }
  finally { client.release(); }
  revalidatePath("/production"); revalidatePath("/inventory"); revalidatePath("/products"); revalidatePath("/");
}

export async function createRecipe(form: FormData) {
  const user = await requireManager();
  const productId = required(form,"product_id");
  const batchOutput = amount(form,"batch_output");
  const ingredients = Array.from({length:8},(_,i)=>({
    id:value(form,`ingredient_${i+1}`),
    quantity:Number(value(form,`quantity_${i+1}`) || 0),
  })).filter(item=>item.id && item.quantity>0);
  if (batchOutput <= 0 || !ingredients.length || ingredients.some(item=>item.id===productId || !Number.isFinite(item.quantity))) {
    throw new Error("Add at least one valid ingredient and check all recipe quantities.");
  }
  if (new Set(ingredients.map(item=>item.id)).size !== ingredients.length) throw new Error("Each ingredient can only appear once in a recipe.");
  const client = await db.connect();
  try {
    await client.query("begin");
    const finished = await client.query("select id from products where id=$1 and product_type='finished' and is_active=true for update",[productId]);
    if (!finished.rowCount) throw new Error("Choose an active finished product for this recipe.");
    for (const ingredient of ingredients) {
      const validIngredient = await client.query("select id from products where id=$1 and product_type in ('raw_material','packaging') and is_active=true",[ingredient.id]);
      if (!validIngredient.rowCount) throw new Error("Recipe ingredients must be active raw materials or packaging items.");
    }
    const recipe = await client.query(
      `insert into recipes (product_id,batch_output,output_unit,instructions)
       values ($1,$2,'piece',$3)
       on conflict (product_id) do update set batch_output=excluded.batch_output,instructions=excluded.instructions,is_active=true
       returning id`,[productId,batchOutput,value(form,"instructions") || null],
    );
    await client.query("delete from recipe_items where recipe_id=$1",[recipe.rows[0].id]);
    for (const ingredient of ingredients) {
      await client.query("insert into recipe_items (recipe_id,ingredient_id,quantity) values ($1,$2,$3)",[recipe.rows[0].id,ingredient.id,ingredient.quantity]);
    }
    await audit(client,user.id,"recipe.saved","recipe",recipe.rows[0].id,{productId,batchOutput,ingredients});
    await client.query("commit");
  } catch(error) { await client.query("rollback"); throw error; }
  finally { client.release(); }
  revalidatePath("/production");
}

export async function createRoute(form: FormData) {
  const user = await requireManager();
  const name = required(form,"name");
  const result = await db.query("insert into delivery_routes (name,description) values ($1,$2) returning id",[name,value(form,"description") || null]);
  await audit(db,user.id,"route.created","route",result.rows[0].id,{name});
  revalidatePath("/routes");
}

export async function assignRouteStop(form: FormData) {
  await requireManager();
  await db.query(
    "insert into route_stops (route_id,customer_id,stop_order,visit_notes) values ($1,$2,$3,$4) on conflict (route_id,customer_id) do update set stop_order=excluded.stop_order,visit_notes=excluded.visit_notes",
    [required(form,"route_id"),required(form,"customer_id"),Math.max(0,Math.floor(amount(form,"stop_order",false))),value(form,"visit_notes") || null],
  );
  revalidatePath("/routes");
}

export async function recordPayment(form: FormData) {
  const user = await requireWorkspaceUser();
  const saleId = required(form,"sale_id");
  const paymentAmount = amount(form,"amount");
  if (paymentAmount <= 0) throw new Error("Payment must be greater than zero.");
  const client = await db.connect();
  try {
    await client.query("begin");
    const sale = await client.query("select id,customer_id,total,amount_paid,status from sales where id=$1 for update",[saleId]);
    if (!sale.rowCount || sale.rows[0].status !== "completed") throw new Error("Select a valid completed invoice.");
    const remaining = Number(sale.rows[0].total)-Number(sale.rows[0].amount_paid);
    if (paymentAmount > remaining) throw new Error("Payment exceeds the outstanding invoice balance.");
    await client.query("update sales set amount_paid=amount_paid+$1 where id=$2",[paymentAmount,saleId]);
    await client.query("insert into payments (payment_number,customer_id,sale_id,amount,method,reference,received_by) values ($1,$2,$3,$4,$5,$6,$7)",
      [`PAY-${Date.now()}`,sale.rows[0].customer_id,saleId,paymentAmount,value(form,"payment_method") || "cash",value(form,"reference") || null,user.id]);
    await audit(client,user.id,"payment.received","sale",saleId,{amount:paymentAmount});
    await client.query("commit");
  } catch(error) { await client.query("rollback"); throw error; }
  finally { client.release(); }
  revalidatePath("/sales"); revalidatePath("/customers"); revalidatePath("/finance"); revalidatePath("/");
}

export async function receivePurchase(form: FormData) {
  const user = await requireManager();
  const supplierId = value(form,"supplier_id") || null;
  const paid = amount(form,"amount_paid",false);
  const items = Array.from({length:10},(_,i)=>({
    productId:value(form,`product_${i+1}`),
    quantity:Number(value(form,`quantity_${i+1}`) || 0),
    unitCost:Number(value(form,`unit_cost_${i+1}`) || 0),
  })).filter(item=>item.productId);
  if (!items.length) throw new Error("Add at least one product or material to this purchase.");
  if (items.some(item=>!Number.isFinite(item.quantity)||item.quantity<=0||!Number.isFinite(item.unitCost)||item.unitCost<0)) {
    throw new Error("Every purchase line needs a valid quantity and unit cost.");
  }
  const total = items.reduce((sum,item)=>sum+item.quantity*item.unitCost,0);
  if (paid > total) throw new Error("Amount paid cannot exceed the purchase total.");
  const client = await db.connect();
  try {
    await client.query("begin");
    if (supplierId) {
      const supplier = await client.query("select id from suppliers where id=$1 and is_active=true",[supplierId]);
      if (!supplier.rowCount) throw new Error("Select a valid supplier.");
    }
    const location = await client.query("select id from stock_locations where name='Main Warehouse' and is_active=true limit 1");
    if (!location.rowCount) throw new Error("Main Warehouse is missing.");
    const locationId = location.rows[0].id as string;
    const productIds = [...new Set(items.map(item=>item.productId))].sort();
    const costSnapshots = new Map<string,number>();
    for (const productId of productIds) {
      const product = await client.query("select id,cost_price from products where id=$1 and is_active=true for update",[productId]);
      if (!product.rowCount) throw new Error("Select valid active products for this purchase.");
      costSnapshots.set(productId,Number(product.rows[0].cost_price));
      await client.query("insert into inventory_balances (product_id,location_id,quantity) values ($1,$2,0) on conflict (product_id,location_id) do nothing",[productId,locationId]);
      await client.query("select quantity from inventory_balances where product_id=$1 and location_id=$2 for update",[productId,locationId]);
    }
    const purchaseNumber = "PUR-" + Date.now();
    const purchase = await client.query(
      "insert into purchases (purchase_number,supplier_id,status,subtotal,total,amount_paid,created_by) values ($1,$2,'received',$3,$3,$4,$5) returning id",
      [purchaseNumber,supplierId,total,paid,user.id],
    );
    for (const item of items) {
      const oldBalance = await client.query("select quantity from inventory_balances where product_id=$1 and location_id=$2",[item.productId,locationId]);
      const oldQuantity = Number(oldBalance.rows[0].quantity);
      const oldCost = costSnapshots.get(item.productId) ?? 0;
      const weightedCost = oldQuantity+item.quantity>0 ? ((oldQuantity*oldCost)+(item.quantity*item.unitCost))/(oldQuantity+item.quantity) : item.unitCost;
      await client.query(
        "insert into purchase_items (purchase_id,product_id,quantity,unit_cost,line_total) values ($1,$2,$3,$4,$5) returning id",
        [purchase.rows[0].id,item.productId,item.quantity,item.unitCost,item.quantity*item.unitCost],
      );
      await client.query("update inventory_balances set quantity=quantity+$1,updated_at=now() where product_id=$2 and location_id=$3",[item.quantity,item.productId,locationId]);
      await client.query("insert into stock_movements (product_id,location_id,movement_type,quantity,unit_cost,reference_type,reference_id,created_by) values ($1,$2,'purchase',$3,$4,'purchase',$5,$6)",
        [item.productId,locationId,item.quantity,item.unitCost,purchase.rows[0].id,user.id]);
      await client.query("update products set cost_price=$1 where id=$2",[weightedCost,item.productId]);
      costSnapshots.set(item.productId,weightedCost);
    }
    if (paid > 0) await client.query(
      "insert into supplier_payments (payment_number,supplier_id,purchase_id,amount,method,received_by) values ($1,$2,$3,$4,$5,$6)",
      ["SPAY-"+Date.now(),supplierId,purchase.rows[0].id,paid,value(form,"payment_method") || "cash",user.id],
    );
    await audit(client,user.id,"purchase.received","purchase",purchase.rows[0].id,{purchaseNumber,total,paid,lineCount:items.length});
    await client.query("commit");
  } catch(error) { await client.query("rollback"); throw error; }
  finally { client.release(); }
  revalidatePath("/purchases"); revalidatePath("/inventory"); revalidatePath("/products"); revalidatePath("/finance"); revalidatePath("/");
}

export async function returnSale(form: FormData) {
  const user = await requireManager();
  const saleId = required(form,"sale_id");
  const reason = required(form,"reason");
  const client = await db.connect();
  try {
    await client.query("begin");
    const sale = await client.query("select id,invoice_number,total,amount_paid,status from sales where id=$1 for update",[saleId]);
    if (!sale.rowCount || sale.rows[0].status !== "completed") throw new Error("Only completed invoices can be returned.");
    const existing = await client.query("select id from sale_returns where sale_id=$1",[saleId]);
    if (existing.rowCount) throw new Error("This invoice already has a recorded return.");
    const items = await client.query("select id,product_id,quantity,unit_price,unit_cost,line_total from sale_items where sale_id=$1",[saleId]);
    if (!items.rowCount) throw new Error("This invoice has no sale items to return.");
    const location = await client.query("select id from stock_locations where name='Main Warehouse' and is_active=true limit 1");
    if (!location.rowCount) throw new Error("Main Warehouse is missing.");
    const locationId = location.rows[0].id;
    const returnNumber = "RET-" + Date.now();
    const returned = await client.query(
      "insert into sale_returns (return_number,sale_id,reason,total,created_by) values ($1,$2,$3,$4,$5) returning id",
      [returnNumber,saleId,reason,Number(sale.rows[0].total),user.id],
    );
    for (const item of items.rows) {
      await client.query("insert into inventory_balances (product_id,location_id,quantity) values ($1,$2,0) on conflict (product_id,location_id) do nothing",[item.product_id,locationId]);
      await client.query("update inventory_balances set quantity=quantity+$1,updated_at=now() where product_id=$2 and location_id=$3",[item.quantity,item.product_id,locationId]);
      await client.query("insert into sale_return_items (return_id,sale_item_id,product_id,quantity,unit_price,unit_cost,line_total) values ($1,$2,$3,$4,$5,$6,$7)",
        [returned.rows[0].id,item.id,item.product_id,item.quantity,item.unit_price,item.unit_cost,item.line_total]);
      await client.query("insert into stock_movements (product_id,location_id,movement_type,quantity,unit_cost,reference_type,reference_id,created_by) values ($1,$2,'sale_return',$3,$4,'sale_return',$5,$6)",
        [item.product_id,locationId,item.quantity,item.unit_cost,returned.rows[0].id,user.id]);
    }
    await client.query("update sales set status='returned' where id=$1",[saleId]);
    const refundAmount = Number(sale.rows[0].amount_paid);
    if (refundAmount > 0) await client.query(
      "insert into refunds (refund_number,sale_id,sale_return_id,amount,method,created_by) values ($1,$2,$3,$4,$5,$6)",
      ["REF-"+Date.now(),saleId,returned.rows[0].id,refundAmount,value(form,"refund_method") || "cash",user.id],
    );
    await audit(client,user.id,"sale.returned","sale",saleId,{returnNumber,reason,refundAmount});
    await client.query("commit");
  } catch(error) { await client.query("rollback"); throw error; }
  finally { client.release(); }
  revalidatePath("/sales"); revalidatePath("/inventory"); revalidatePath("/customers"); revalidatePath("/finance"); revalidatePath("/reports"); revalidatePath("/");
}
