const express = require("express");
const mongoose = require("mongoose");
const Menu = require("./models/Menu");
const Order = require("./models/Order");
const Table = require("./models/Table");
const Reservation = require("./models/Reservation");
const Inventory = require("./models/Inventory");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const Admin = require("./models/Admin");

const JWT_SECRET = "mysecretkey";




const app = express();
app.use(express.json());

const verifyAdmin = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ message: "No token provided" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: "Invalid token" });
  }
};


// MongoDB connection
mongoose
  .connect("mongodb://127.0.0.1:27017/restaurantDB")
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log(err));

// TEST route
app.get("/", (req, res) => {
  res.send("Restaurant API Running");
});

// 👉 POST MENU (THIS IS IMPORTANT)
app.post("/menu", async (req, res) => {
  try {
    const menuItem = new Menu(req.body);
    await menuItem.save();
    res.status(201).json(menuItem);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.post("/admin/register", async (req, res) => {
  try {
    const { email, password } = req.body;

    const hashedPassword = await bcrypt.hash(password, 10);

    const admin = new Admin({
      email,
      password: hashedPassword
    });

    await admin.save();

    res.json({ message: "Admin created successfully" });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.post("/admin/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const admin = await Admin.findOne({ email });
    if (!admin) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: admin._id, role: "admin" },
      JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.json({ token });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post("/inventory", verifyAdmin, async (req, res) => {
  try {
    const item = new Inventory(req.body);
    await item.save();
    res.json(item);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});



app.post("/orders", async (req, res) => {
  try {
    const { items } = req.body;

    let totalAmount = 0;

    // 1️⃣ Check inventory & calculate total
    for (let item of items) {
      const inventoryItem = await Inventory.findOne({ itemName: item.name });

      if (!inventoryItem) {
        return res.status(400).json({
          message: `Item not found in inventory: ${item.name}`
        });
      }

      if (inventoryItem.quantity < item.quantity) {
        return res.status(400).json({
          message: `Not enough stock for ${item.name}`
        });
      }

      totalAmount += item.price * item.quantity;
    }

    // 2️⃣ Reduce inventory
    for (let item of items) {
      await Inventory.findOneAndUpdate(
        { itemName: item.name },
        { $inc: { quantity: -item.quantity } }
      );
    }

    // 3️⃣ Save order
    const order = new Order({
      items,
      totalAmount
    });

    await order.save();

    res.status(201).json(order);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.put("/orders/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    const { id } = req.params;

    // validate status
    const allowedStatus = ["Pending", "Completed", "Cancelled"];
    if (!allowedStatus.includes(status)) {
      return res.status(400).json({
        message: "Invalid status value"
      });
    }

    const order = await Order.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    );

    if (!order) {
      return res.status(404).json({
        message: "Order not found"
      });
    }

    res.json({
      message: "Order status updated",
      order
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


app.post("/tables", async (req, res) => {
  try {
    const table = new Table(req.body);
    await table.save();
    res.status(201).json(table);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});
app.post("/reservations", async (req, res) => {
  try {
    const { customerName, tableNumber, date, time } = req.body;

    const table = await Table.findOne({ tableNumber });

    if (!table || !table.isAvailable) {
      return res.status(400).json({ message: "Table not available" });
    }

    const reservation = new Reservation({
      customerName,
      tableNumber,
      date,
      time
    });

    table.isAvailable = false;
    await table.save();
    await reservation.save();

    res.status(201).json(reservation);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});
app.post("/inventory", async (req, res) => {
  try {
    const { itemName, quantity, unit, minStock } = req.body;

    let item = await Inventory.findOne({ itemName });

    if (item) {
      item.quantity += quantity;

      if (minStock !== undefined) {
        item.minStock = minStock;
      }

      await item.save();

      return res.json({
        message: "Inventory updated",
        item
      });
    }

    item = new Inventory({
      itemName,
      quantity,
      unit,
      minStock
    });

    await item.save();

    res.status(201).json({
      message: "Inventory item added",
      item
    });

  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});


// 👉 GET MENU
app.get("/menu", async (req, res) => {
  const items = await Menu.find();
  res.json(items);
});
app.get("/orders", async (req, res) => {
  const orders = await Order.find();
  res.json(orders);
});
app.get("/tables", async (req, res) => {
  const tables = await Table.find();
  res.json(tables);
});
app.get("/reservations", async (req, res) => {
  const reservations = await Reservation.find();
  res.json(reservations);
});
app.get("/inventory", async (req, res) => {
  const items = await Inventory.find();
  res.json(items);
});


app.get("/inventory/low-stock", async (req, res) => {
  try {
    const lowStockItems = await Inventory.find({
      $expr: { $lt: ["$quantity", "$minStock"] }
    });

    res.json({
      count: lowStockItems.length,
      items: lowStockItems
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});




app.listen(5000, () => {
  console.log("Server started on port 5000");
});
