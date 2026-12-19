const http = require("http");
const fs = require("fs");
const path = require("path");

const port = Number(process.env.PORT || 3000);

function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)\=(.*)$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

loadEnvFile();

const demoProducts = [
  {
    id: "1",
    title: "AuraGlow LED Face Mask",
    price: "39.99",
    compareAtPrice: "59.99",
    image: "https://images.unsplash.com/photo-1619451334792-150fd785ee74?auto=format&fit=crop&w=900&q=85",
    category: "Beauty",
    description: "A lightweight, rechargeable beauty essential for effortless at-home routines."
  },
  {
    id: "2",
    title: "CloudRest Neck Pillow",
    price: "28.50",
    compareAtPrice: "42.00",
    image: "https://images.unsplash.com/photo-1584302179602-e4c3d3fd629d?auto=format&fit=crop&w=900&q=85",
    category: "Lifestyle",
    description: "Soft memory foam support made for travel, reading and deep rest."
  },
  {
    id: "3",
    title: "MiniBrew Portable Blender",
    price: "34.99",
    compareAtPrice: "49.99",
    image: "https://images.unsplash.com/photo-1570197788417-0e82375c9371?auto=format&fit=crop&w=900&q=85",
    category: "Kitchen",
    description: "Blend smoothies and shakes anywhere with a compact USB-rechargeable design."
  },
  {
    id: "4",
    title: "Pulse Smart Fitness Ring",
    price: "46.00",
    compareAtPrice: "69.00",
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85",
    category: "Tech",
    description: "Track activity and daily goals with a discreet, comfortable fitness ring."
  }
];

function json(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(body));
}

function normalizeZendropProduct(product, index) {
  const source = product.product || product;
  const variant = Array.isArray(source.variants) ? source.variants[0] : null;
  return {
    id: String(source.id || source._id || index),
    title: source.title || source.name || "Untitled product",
    price: String(variant?.price || source.price || "0"),
    compareAtPrice: String(variant?.compare_at_price || source.compareAtPrice || ""),
    image: source.image_url || source.image?.src || source.images?.[0]?.src || source.images?.[0]?.url || "",
    category: source.category || source.category_name || "Trending",
    description: source.description || "",
    variantId: variant?.shopify_variant_id || variant?.shopifyVariantId || source.shopify_variant_id || source.shopifyVariantId || null
  };
}

async function getProducts() {
  if (!process.env.ZENDROP_API_URL || !process.env.ZENDROP_API_KEY) {
    return demoProducts;
  }

  const response = await fetch(process.env.ZENDROP_API_URL, {
    headers: {
      Authorization: `Bearer ${process.env.ZENDROP_API_KEY}`,
      "Content-Type": "application/json"
    }
  });

  if (!response.ok) throw new Error(`Zendrop API returned ${response.status}`);
  const data = await response.json();
  const products = Array.isArray(data) ? data : data.products || data.data || [];
  return products.map(normalizeZendropProduct);
}

async function createShopifyCheckout(items) {
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  if (!domain || !token) {
    throw new Error("Shopify is not configured");
  }

  const lines = items
    .filter((item) => item.variantId)
    .map((item) => ({ merchandiseId: item.variantId, quantity: item.quantity }));

  if (!lines.length) throw new Error("No Shopify variant IDs were provided");

  const query = `
    mutation cartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart { checkoutUrl }
        userErrors { field message }
      }
    }
  `;

  const response = await fetch(`https://${domain}/api/2025-10/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": token
    },
    body: JSON.stringify({ query, variables: { input: { lines } } })
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.errors?.[0]?.message || "Shopify checkout failed");
  const result = data.data?.cartCreate;
  if (result?.userErrors?.length) throw new Error(result.userErrors.map((error) => error.message).join(", "));
  if (!result?.cart?.checkoutUrl) throw new Error("Shopify did not return a checkout URL");
  return result.cart.checkoutUrl;
}

function serveStatic(req, res) {
  const requested = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const filePath = path.join(__dirname, "public", path.normalize(requested).replace(/^[/\\]+/, ""));
  if (!filePath.startsWith(path.join(__dirname, "public"))) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
    res.writeHead(200, { "Content-Type": types[path.extname(filePath)] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/api/health") {
    json(res, 200, { status: "ok", store: "Velora" });
    return;
  }

  if (req.method === "GET" && req.url === "/api/config") {
    json(res, 200, {
      zendropConfigured: Boolean(process.env.ZENDROP_API_URL && process.env.ZENDROP_API_KEY),
      shopifyConfigured: Boolean(process.env.SHOPIFY_STORE_DOMAIN && process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN)
    });
    return;
  }

  if (req.method === "GET" && req.url === "/api/products") {
    try {
      json(res, 200, await getProducts());
    } catch (error) {
      json(res, 502, { error: error.message });
    }
    return;
  }

  if (req.method === "POST" && req.url === "/api/newsletter") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10000) req.destroy();
    });
    req.on("end", () => {
      try {
        const parsed = JSON.parse(body || "{}");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(parsed.email || ""))) {
          json(res, 400, { error: "Enter a valid email address" });
          return;
        }
        json(res, 201, { subscribed: true });
      } catch {
        json(res, 400, { error: "Invalid request" });
      }
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/shopify/checkout") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 100000) req.destroy();
    });
    req.on("end", async () => {
      try {
        const parsed = JSON.parse(body || "{}");
        const checkoutUrl = await createShopifyCheckout(parsed.items || []);
        json(res, 200, { checkoutUrl });
      } catch (error) {
        json(res, 400, { error: error.message });
      }
    });
    return;
  }

  serveStatic(req, res);
});

server.listen(port, () => {
  console.log(`Velora is running at http://localhost:${port}`);
});
