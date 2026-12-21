import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Elisha Sweets Management System",
    short_name: "ESMS",
    description: "Business management for Elisha Sweets",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f8f9",
    theme_color: "#176b55",
    orientation: "any",
    categories: ["business", "productivity"],
  };
}
