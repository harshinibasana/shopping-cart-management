const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    googleId: { type: String, required: true },
    displayName: { type: String, required: true },
    email: { type: String, required: true },
    token: { type: String } // Optional field for storing the OAuth token
});

module.exports = mongoose.model('User', UserSchema);
