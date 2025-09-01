const express = require('express');
const session = require('express-session');
const mongoose = require('mongoose');
const passport = require('passport');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const jwt = require('jsonwebtoken');
const PORT = 3000;
dotenv.config();
const { Strategy: JwtStrategy, ExtractJwt } = require('passport-jwt');
const User = require('./user');
const cors = require('cors');
const { MongoClient } = require("mongodb");



const opts = {
  jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
  secretOrKey: process.env.JWT_SECRET // Ensure this is defined in your .env file
};
passport.use(new JwtStrategy(opts, async (jwt_payload, done) => {
  try {
    const user = await User.findOne({ googleId: jwt_payload.userId });
    if (user) {
      return done(null, user);
    }
    return done(null, false);
  } catch (error) {
    return done(error, false);
  }
}));
const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(passport.initialize());

mongoose.connect('mongodb://localhost:27017/products')
  .then(() => {
    console.log('MongoDB Connected');
  })
  .catch((error) => {
    console.error('Error connecting to MongoDB', error);
  });



// Define Product and Cart Models
const Product = mongoose.model('Product', new mongoose.Schema({
  name: String,
  price: Number,
  description: String,
}));

const Cart = mongoose.model('Cart', new mongoose.Schema({
  userId: String,
  items: [{ productId: mongoose.Schema.Types.ObjectId, quantity: Number }],
}));

// Google OAuth Setup
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: "http://localhost:3000/auth/google/callback",
}, (token, tokenSecret, profile, done) => {
  return done(null, { profile, token });
}));

// Session middleware setup
app.use(session({
  secret: "your-session-secret",  // Secret string for session encryption
  resave: false,  // Don't save session if unmodified
  saveUninitialized: true  // Save session even if not modified
}));

app.use(passport.initialize());
app.use(passport.session());
passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

// Routes
app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

app.get('/auth/google/callback', passport.authenticate('google', { failureRedirect: '/' }),
  async (req, res) => {
    if (!req.user) {
      return res.redirect('http://127.0.0.1:5500?error=auth_failed');
    }

    const token = jwt.sign({ userId: req.user.profile.id }, process.env.JWT_SECRET);

    // Redirect back to frontend and pass the token
    res.redirect(`http://127.0.0.1:5500?token=${token}`);
  });


// Middleware to check authentication
const authenticateJWT = (req, res, next) => {
  const token = req.header('Authorization')?.split(' ')[1];

  if (!token) return res.status(401).json({ message: 'Unauthorized' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Forbidden' });
    req.user = user;
    next();
  });
};
// JWT strategy for Passport.js


// Product Routes

/*app.post('/products', (req, res) => {
  try {
      // Your product creation logic here
      const { name, price, description } = req.body;
  const newProduct = new Product({ name, price, description });
  } catch (error) {
      console.error(error); // Log error to the console
      res.status(400).json({ error: error.message }); // Send detailed error response
  }
});*/

app.post('/products', authenticateJWT, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized access' });
    }
    else {
      const { name, price, description } = req.body;
      const newProduct = new Product({ name, price, description });
      await newProduct.save();
      res.json(newProduct);
    }
  } catch (error) {
    console.error(error); // Log error to the console
    res.status(400).json({ error: error.message }); // Send detailed error response
  }
});

app.get('/products', async (req, res) => {
  const products = await Product.find();
  res.json(products);
});

app.put('/products/:id', authenticateJWT, async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(product);
});

// Inside the POST /cart route:


app.use(express.json());

// Inside the POST /cart route:

// Inside the POST /cart route:
const { ObjectId } = require('mongodb');

// Inside the POST /cart route:
app.post("/cart", authenticateJWT, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized access" });
  }

  const { productId, quantity } = req.body;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).send({ message: "Invalid product ID format" });
  }

  try {
    // ✅ Ensure product exists before adding it to cart
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).send({ message: "Product not found" });
    }

    let cart = await Cart.findOne({ userId: req.user.userId });
    if (!cart) {
      cart = new Cart({ userId: req.user.userId, items: [] });
    }

    // ✅ Store productId as ObjectId reference
    const itemIndex = cart.items.findIndex((item) => item.productId.equals(productId));
    if (itemIndex > -1) {
      cart.items[itemIndex].quantity += quantity;
    } else {
      cart.items.push({ productId: new mongoose.Types.ObjectId(productId), quantity });
    }

    await cart.save();
    res.json({ message: "Product added to cart", cart });
  } catch (error) {
    console.error("Error adding to cart:", error);
    res.status(500).send({ message: "Failed to add product to cart." });
  }
});

app.get('/cart', authenticateJWT, async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user.userId })
      .populate({
        path: 'items.productId',
        model: 'Product',  // ✅ Explicitly specify the model
        select: 'name price' // ✅ Only fetch `name` and `price`
      });

    if (!cart || !cart.items.length) {
      return res.json([]);
    }

    console.log("Cart Response:", JSON.stringify(cart, null, 2)); // Debugging

    res.json(cart.items);
  } catch (error) {
    console.error("Error viewing cart:", error);
    res.status(500).send({ message: "Internal server error" });
  }
});




app.delete('/cart/:productId', authenticateJWT, async (req, res) => {
  const { productId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).send({ message: "Invalid product ID format" });
  }

  try {
    const result = await Cart.updateOne(
      { userId: req.user.userId },
      { $pull: { items: { productId } } }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).send({ message: "Product not found in cart" });
    }

    res.send({ message: "Product removed from cart" });
  } catch (error) {
    console.error("Error removing from cart:", error);
    res.status(500).send({ message: "Internal server error" });
  }
});


app.delete('/cart', authenticateJWT, async (req, res) => {
  await Cart.findOneAndDelete({ userId: req.user.userId });
  res.json({ message: 'Cart cleared' });
});

app.get('/cart/total', authenticateJWT, async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user.userId })
      .populate({
        path: 'items.productId',
        model: 'Product',  // ✅ Ensure it's linked to Product schema
        select: 'price' // ✅ Only fetch `price`
      });

    if (!cart || !cart.items.length) {
      return res.json({ total: 0 }); // ✅ Return 0 if cart is empty
    }

    // ✅ Calculate total price
    const total = cart.items.reduce((sum, item) => {
      const price = item.productId?.price || 0; // ✅ Handle missing prices
      return sum + price * item.quantity;
    }, 0);

    console.log("Total Price:", total); // Debugging

    res.json({ total });
  } catch (error) {
    console.error("Error calculating total:", error);
    res.status(500).send({ message: "Internal server error" });
  }
});


app.listen(PORT, () => console.log(`Server running on port http://localhost:${PORT}`));
