const productGrid = document.querySelector("#products-grid");
const cartDrawer = document.querySelector(".cart-drawer");
const drawerOverlay = document.querySelector(".drawer-overlay");
const cartItemsEl = document.querySelector(".cart-items");
const cartCountEl = document.querySelector(".cart-count");
const cartTotalEl = document.querySelector(".cart-total strong");
const toastEl = document.querySelector(".toast");
let products = [];
let cart = JSON.parse(localStorage.getItem("velora-cart") || "[]");
let activeCategory = "All";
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

function formatPrice(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value || 0));
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function openCart() {
  cartDrawer.classList.add("open");
  drawerOverlay.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
}

function closeCart() {
  cartDrawer.classList.remove("open");
  drawerOverlay.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
}

function renderProducts() {
  const visibleProducts = activeCategory === "All"
    ? products
    : products.filter((product) => product.category === activeCategory);

  if (!visibleProducts.length) {
    productGrid.innerHTML = '<p>No products found in this category.</p>';
    return;
  }

  productGrid.innerHTML = visibleProducts.map((product) => `
    <article class="product-card">
      <div class="product-image">
        <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.title)}" />
        <span class="product-tag">${escapeHtml(product.category)}</span>
        <button class="quick-add" type="button" data-product-id="${escapeHtml(product.id)}">Quick add</button>
      </div>
      <div class="product-details">
        <h3>${escapeHtml(product.title)}</h3>
        <div class="product-price">
          <strong>${formatPrice(product.price)}</strong>
          ${product.compareAtPrice ? `<del>${formatPrice(product.compareAtPrice)}</del>` : ""}
        </div>
      </div>
    </article>
  `).join("");
}

function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  cartCountEl.textContent = count;
  cartTotalEl.textContent = formatPrice(total);
  localStorage.setItem("velora-cart", JSON.stringify(cart));

  if (!cart.length) {
    cartItemsEl.innerHTML = '<p class="cart-empty">Your cart is empty.</p>';
    return;
  }

  cartItemsEl.innerHTML = cart.map((item) => `
    <div class="cart-item">
      <img src="${escapeHtml(item.image)}" alt="" />
      <div>
        <h3>${escapeHtml(item.title)}</h3>
        <strong>${formatPrice(item.price)}</strong>
        <div class="cart-item-controls">
          <button type="button" data-cart-action="decrease" data-product-id="${item.id}" aria-label="Decrease quantity">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-cart-action="increase" data-product-id="${item.id}" aria-label="Increase quantity">+</button>
        </div>
      </div>
      <button class="cart-item-remove" type="button" data-cart-action="remove" data-product-id="${item.id}" aria-label="Remove item">×</button>
    </div>
  `).join("");
}

async function loadProducts() {
  try {
    const response = await fetch("./api/products");
    if (!response.ok) throw new Error("Could not load products");
    products = await response.json();
  } catch (error) {
    products = demoProducts;
  }
  renderProducts();
}

document.querySelectorAll(".category-filter").forEach((button) => {
  button.addEventListener("click", () => {
    activeCategory = button.dataset.category;
    document.querySelectorAll(".category-filter").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    renderProducts();
  });
});

document.querySelector(".filter-reset").addEventListener("click", () => {
  activeCategory = "All";
  document.querySelectorAll(".category-filter").forEach((item) => {
    item.classList.toggle("active", item.dataset.category === "All");
  });
  renderProducts();
});

const searchModal = document.querySelector(".search-modal");
const searchInput = document.querySelector("#search-input");
const searchResults = document.querySelector(".search-results");

function openSearch() {
  searchModal.classList.add("open");
  searchModal.setAttribute("aria-hidden", "false");
  drawerOverlay.classList.add("open");
  searchInput.focus();
  renderSearchResults("");
}

function closeSearch() {
  searchModal.classList.remove("open");
  searchModal.setAttribute("aria-hidden", "true");
  drawerOverlay.classList.remove("open");
  searchInput.value = "";
}

function renderSearchResults(query) {
  const normalized = query.trim().toLowerCase();
  const matches = products.filter((product) =>
    `${product.title} ${product.category} ${product.description || ""}`.toLowerCase().includes(normalized)
  ).slice(0, 6);

  searchResults.innerHTML = matches.length
    ? matches.map((product) => `
      <button class="search-result" type="button" data-product-id="${escapeHtml(product.id)}">
        <img src="${escapeHtml(product.image)}" alt="" />
        <span><strong>${escapeHtml(product.title)}</strong><span>${escapeHtml(product.category)}</span></span>
        <strong>${formatPrice(product.price)}</strong>
      </button>
    `).join("")
    : '<p>No matching products.</p>';
}

document.querySelector(".search-button").addEventListener("click", openSearch);
document.querySelector(".search-close").addEventListener("click", closeSearch);
searchInput.addEventListener("input", () => renderSearchResults(searchInput.value));
drawerOverlay.addEventListener("click", () => {
  closeCart();
  closeSearch();
});
searchResults.addEventListener("click", (event) => {
  const button = event.target.closest("[data-product-id]");
  if (!button) return;
  const product = products.find((item) => item.id === button.dataset.productId);
  if (!product) return;
  closeSearch();
  document.querySelector("#shop").scrollIntoView({ behavior: "smooth" });
  showToast(`${product.title} ready to shop`);
});

document.querySelector(".newsletter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = new FormData(event.currentTarget).get("email");
  localStorage.setItem("velora-newsletter-email", String(email));
  event.currentTarget.reset();
  showToast("Welcome to the Velora list");
});

productGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-product-id]");
  if (!button) return;
  const product = products.find((item) => item.id === button.dataset.productId);
  if (!product) return;
  const existing = cart.find((item) => item.id === product.id);
  if (existing) existing.quantity += 1;
  else cart.push({ ...product, quantity: 1 });
  renderCart();
  openCart();
  showToast(`${product.title} added to cart`);
});

document.querySelector(".cart-button").addEventListener("click", openCart);
document.querySelector(".cart-close").addEventListener("click", closeCart);
drawerOverlay.addEventListener("click", closeCart);

cartItemsEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-cart-action]");
  if (!button) return;
  const item = cart.find((entry) => entry.id === button.dataset.productId);
  if (!item) return;
  if (button.dataset.cartAction === "increase") item.quantity += 1;
  if (button.dataset.cartAction === "decrease") item.quantity -= 1;
  if (button.dataset.cartAction === "remove" || item.quantity <= 0) {
    cart = cart.filter((entry) => entry.id !== item.id);
  }
  renderCart();
});

document.querySelector(".checkout-button").addEventListener("click", async (event) => {
  if (!cart.length) {
    showToast("Your cart is empty");
    return;
  }

  event.currentTarget.disabled = true;
  event.currentTarget.textContent = "Connecting...";
  try {
    const response = await fetch("/api/shopify/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: cart.map((item) => ({
          quantity: item.quantity,
          variantId: item.variantId || item.shopifyVariantId
        }))
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    window.location.assign(data.checkoutUrl);
  } catch (error) {
    showToast(error.message || "Shopify checkout unavailable");
  } finally {
    event.currentTarget.disabled = false;
    event.currentTarget.textContent = "Checkout securely";
  }
});

loadProducts();
renderCart();
