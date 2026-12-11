import express from "express";

import {
    getAllCustomers,
  registerCustomer,
  updateCustomerLocation,
} from "../controllers/customer.controller.js";

const router = express.Router();

router.get("/", getAllCustomers);

router.post("/register", registerCustomer);

router.patch("/:customerId/location", updateCustomerLocation);



export default router;
