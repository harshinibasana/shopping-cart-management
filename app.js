const apiUrl = 'http://localhost:3000';

// Google Login
document.getElementById('google-login-btn').onclick = () => {
    window.location.href = `${apiUrl}/auth/google`;
};

// Fetch Product Data
async function loadProducts() {
    const response = await fetch(`${apiUrl}/products`);
    const products = await response.json();
    let productHtml = '<h3>Available Products</h3><ul>';
    products.forEach(product => {
        productHtml += `<li>${product.name} - $${product.price} <button onclick="addToCart('${product._id}')">Add to Cart</button></li>`;
    });
    productHtml += '</ul>';
    document.getElementById('products').innerHTML = productHtml;
}

// Add Product to Database
async function addProduct() {
    const name = document.getElementById('product-name').value;
    const price = document.getElementById('product-price').value;
    const description = document.getElementById('product-description').value;
    const token = localStorage.getItem('auth-token');

    const response = await fetch(`${apiUrl}/products`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, price, description })
    });

    if (response.ok) {
        loadProducts(); // Refresh the product list after adding a new one
    } else {
        alert('Failed to add product');
    }
}

// Add Product to Cart
async function addToCart(productId) {
    const token = localStorage.getItem('auth-token');
    if (!token) {
        alert("You must be logged in to add items to the cart.");
        return;
    }

    try {
        const response = await fetch(`${apiUrl}/cart`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ productId, quantity: 1 })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        alert('Product added to cart');
    } catch (error) {
        console.error("Error adding to cart:", error);
        alert('Failed to add product to cart');
    }
}


// View Cart
async function viewCart() {
    const token = localStorage.getItem('auth-token');
    if (!token) {
        alert("You must be logged in to view the cart.");
        return;
    }

    try {
        const response = await fetch(`${apiUrl}/cart`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        const cartItems = await response.json();

        let cartHtml = '<h3>Your Cart</h3><ul>';
        cartItems.forEach(item => {
            const product = item.productId || {}; // Ensure product exists
            const name = product.name || "Unknown Product"; // Default value
            const price = product.price !== undefined ? `$${product.price}` : "No Price";

            cartHtml += `
                <li>${name} - ${price} x ${item.quantity} 
                    <button onclick="removeFromCart('${product._id}')">Remove</button>
                </li>`;
        });
        cartHtml += '</ul>';
        document.getElementById('cart-items').innerHTML = cartHtml;

    } catch (error) {
        console.error("Error viewing cart:", error);
        alert('Failed to load cart');
    }
}


// Remove Item from Cart
async function removeFromCart(productId) {
    const token = localStorage.getItem('auth-token');
    const response = await fetch(`${apiUrl}/cart/${productId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
    });

    if (response.ok) {
        viewCart(); // Refresh cart view after removing an item
    } else {
        alert('Failed to remove product from cart');
    }
}

// Get Total Price of Items in Cart
async function getTotal() {
    const token = localStorage.getItem('auth-token');
    const response = await fetch(`${apiUrl}/cart/total`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();
    document.getElementById('total-price').innerText = `Total Price: $${data.total}`;
}

// Clear Cart
async function clearCart() {
    const token = localStorage.getItem('auth-token');
    const response = await fetch(`${apiUrl}/cart`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
    });

    if (response.ok) {
        viewCart(); // Refresh cart view after clearing
    } else {
        alert('Failed to clear cart');
    }
}

// Logout User
document.getElementById('logout-btn').onclick = () => {
    localStorage.removeItem('auth-token');
    window.location.reload();
};

// Load Products When Page Loads
// Store token from URL after Google login
window.onload = () => {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');

    if (token) {
        localStorage.setItem('auth-token', token); // ✅ Save token
        window.history.replaceState({}, document.title, "/"); // ✅ Remove token from URL
    }

    console.log("Stored Token:", localStorage.getItem('auth-token')); // ✅ Debugging line

    loadProducts(); // Load products after login
};


