import React, { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
  Box,
  Button,
  Divider,
  TextField,
  Typography,
  MenuItem,
  Select,
  Card,
  CardContent,
  CardMedia,
  IconButton,
  Checkbox,
  FormControlLabel,
  createTheme,
  ThemeProvider,
  useMediaQuery,
  InputAdornment,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
} from "@mui/material";
import { motion } from "framer-motion";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import SearchIcon from "@mui/icons-material/Search";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import CloseIcon from "@mui/icons-material/Close";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import LinkIcon from "@mui/icons-material/Link";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import SendIcon from "@mui/icons-material/Send";

import EditIcon from "@mui/icons-material/Edit";

import OrderDetailsPopup from "./OrderDetailsPopup";

import ReactConfetti from "react-confetti";
import axios from "axios";
import { withSellableInventory } from "../utils/productInventory";
import getOrderLinkUtm from "../utils/orderLinkUtm";
import { roundMoney } from "../utils/money";
import { checkoutCustomerName } from "../utils/checkoutCustomerName";

import {
  addToCart,
  removeFromCart,
  setSelection,
  setDiscountModalOpen,
  setDiscountType,
  setDiscountValue,
  setAppliedDiscount,
  setShippingInput,
  setShippingCost,
  setPhoneNumber,
  setAddresses,
  setAddressCategory,
  setSelectedAddressIndex,
  setNewAddress,
  setConfirmedAddress,
  setAddressConfirmed,
  setPaymentMethod,
  setRazorpayLink,
  setTransactionId,
  setCustomerName,
  setCustomerId,
  setTrustedCustomerIdentity,
  setBillingSameAsShipping,
  updateCartItemQuantity,
} from "../features/cart/cartSlice";

// List of Indian states/UTs for the dropdown
const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar",
  "chandigarh",
];

// Custom theme with a consistent color palette and typography
const theme = createTheme({
  palette: {
    primary: {
      main: "#000000",
    },
    secondary: {
      main: "#f50057",
    },
    background: {
      default: "#f5f5f5",
      paper: "#ffffff",
    },
  },
  typography: {
    fontFamily: "'Roboto', sans-serif",
    fontSize: 14,
    h6: {
      fontWeight: 600,
      fontSize: "1rem",
    },
    subtitle2: {
      fontWeight: 500,
      fontSize: "0.8rem",
    },
  },
});

const fadeUpVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const API_ORIGIN =
  (process.env.REACT_APP_API_BASE_URL ||
    (typeof window !== "undefined" && ["localhost", "127.0.0.1"].includes(window.location.hostname)
      ? "http://localhost:5001"
      : "https://muditamleads-14f32a10d7f7.herokuapp.com")).replace(/\/+$/, "");

const getSessionUserHeaders = () => {
  return {};
};

const dateInputValueDaysFromToday = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const splitCustomerName = (fullName) => {
  const [firstName = "", ...lastNameParts] = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  return { firstName, lastName: lastNameParts.join(" ") };
};

// Consistent style for buttons
const buttonStyle = {
  textTransform: "none",
  borderRadius: "20px",
  padding: "6px 16px",
};

const CartDrawer = ({ closeDrawer, repunchSource, onOrderCreated, onBusyChange, onRepunchError }) => {
  const dispatch = useDispatch();
  const checkoutApiOrigin = API_ORIGIN;
  const [repunchError, setRepunchError] = useState("");
  const [repunchIdentityLoading, setRepunchIdentityLoading] = useState(Boolean(repunchSource));
  const [transactionIdError, setTransactionIdError] = useState("");
  const [repunchLocked, setRepunchLocked] = useState(false);
  const [prefillWarning, setPrefillWarning] = useState("");
  const repunchPrefilled = React.useRef(false);
  const repunchUserEdits = React.useRef({ payment: false, discount: false });
  const [repunchDefaults, setRepunchDefaults] = useState(null);
  const submittingRepunch = React.useRef(false);
  const [activeSection, setActiveSection] = useState("ordering");
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [showOrderSuccess, setShowOrderSuccess] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [showOrderDetailsPopup, setShowOrderDetailsPopup] = useState(false);
  const [orderNotes, setOrderNotes] = useState("");
  const [notesMessage, setNotesMessage] = useState("");
  const [shakeCart, setShakeCart] = useState(false);

  // At the top of your component (inside CartDrawer)
  const [editingAddressIndex, setEditingAddressIndex] = useState(null);
  const [editAddressData, setEditAddressData] = useState({});


  // Keep track of window size for react-confetti
  const [confettiSize, setConfettiSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });

  // Local state for new customer details
  const [newCustomerFirstName, setNewCustomerFirstName] = useState("");
  const [newCustomerLastName, setNewCustomerLastName] = useState("");
  const [showCreateCustomerPopup, setShowCreateCustomerPopup] = useState(false);
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [isUpdatingCustomerPhone, setIsUpdatingCustomerPhone] = useState(false);
  const [customerCountryCodeFix, setCustomerCountryCodeFix] = useState(null);
  const [customerPromptMessage, setCustomerPromptMessage] = useState("");
  const [customerPopupError, setCustomerPopupError] = useState("");
  const [addressFetchMessage, setAddressFetchMessage] = useState("");
  const [customerLookupError, setCustomerLookupError] = useState("");
  const [isCheckingCustomer, setIsCheckingCustomer] = useState(false);
  const customerLookupRequestId = React.useRef(0);
  const customerLookupAbortController = React.useRef(null);

  const [isOrderLoading, setIsOrderLoading] = useState(false);

  const storedUser = sessionStorage.getItem("user");
  const loggedInUser = storedUser ? JSON.parse(storedUser) : {};
  const loggedInAgentName = loggedInUser.fullName || "Default Agent";

  const [phonePeLink, setPhonePeLink] = useState("");
  // const [razorpayPaymentLink, setRazorpayPaymentLink] = useState("");
  const [copyStatus, setCopyStatus] = useState("");

  const [partialPaidAmount, setPartialPaidAmount] = useState("");
  const [isFutureOrder, setIsFutureOrder] = useState(false);
  const [futureOrderDate, setFutureOrderDate] = useState("");
  const [futureOrderId, setFutureOrderId] = useState(null);
  const [futureOrderData, setFutureOrderData] = useState(null);
  const [orderLinkUrl, setOrderLinkUrl] = useState("");
  const [orderLinkId, setOrderLinkId] = useState("");
  const [creatingOrderLink, setCreatingOrderLink] = useState(false);
  const [lastPaymentMethod, setLastPaymentMethod] = useState("");

  // Pulling data from Redux store
  const {
    cart,
    selection,
    discountModalOpen,
    discountType,
    discountValue,
    appliedDiscount,
    shippingInput,
    shippingCost,
    phoneNumber,
    addresses,
    addressCategory,
    selectedAddressIndex,
    newAddress,
    confirmedAddress,
    addressConfirmed,
    paymentMethod,
    razorpayLink,
    transactionId,
    customerName,
    customerId,
    billingSameAsShipping,
  } = useSelector((state) => state.cart);
  const lastVerifiedCustomerPhone = React.useRef(
    customerId ? String(phoneNumber || "").replace(/\D/g, "").slice(-10) : ""
  );

  const orderLinkInputsFingerprint = JSON.stringify({
    paymentMethod,
    partialPaidAmount,
    discountType,
    discountValue,
    appliedDiscount,
    shippingCost,
    confirmedAddress,
    cart,
  });
  const orderLinkCustomerFingerprint = JSON.stringify({ phoneNumber, customerId, customerName });

  useEffect(() => {
    if (!repunchSource) return;
    const controller = new AbortController();
    setRepunchIdentityLoading(true);
    axios.get(`${API_ORIGIN}/api/repunch-orders/${encodeURIComponent(repunchSource._id)}/customer-identity`, {
      withCredentials: true,
      signal: controller.signal,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      dispatch(setTrustedCustomerIdentity(data));
      const originalDiscount = Number(data?.appliedDiscount);
      const discountPercent = data?.discountPercent == null ? null : Number(data.discountPercent);
      const defaults = {
        paymentMethod: ["COD", "Prepaid", "Partial Paid"].includes(data?.paymentMethod) ? data.paymentMethod : "",
        appliedDiscount: Number.isFinite(originalDiscount) && originalDiscount >= 0 ? originalDiscount : 0,
        discountPercent: Number.isFinite(discountPercent) && discountPercent >= 0 && discountPercent <= 100 ? discountPercent : null,
      };
      setRepunchDefaults(defaults);
      if (!repunchUserEdits.current.payment && defaults.paymentMethod) {
        dispatch(setPaymentMethod(data.paymentMethod));
      }
      if (!repunchUserEdits.current.discount) {
        const percentage = defaults.discountPercent;
        dispatch(setDiscountType(percentage !== null && defaults.appliedDiscount > 0 ? "percentage" : "amount"));
        dispatch(setDiscountValue(percentage !== null && defaults.appliedDiscount > 0 ? String(Number(percentage.toFixed(4))) : defaults.appliedDiscount > 0 ? String(defaults.appliedDiscount) : ""));
      }
    }).catch((error) => {
      if (!controller.signal.aborted) setRepunchError(error.response?.data?.message || "Unable to verify the original Shopify customer.");
    }).finally(() => {
      if (!controller.signal.aborted) setRepunchIdentityLoading(false);
    });
    return () => controller.abort();
  }, [dispatch, repunchSource]);
  const previousOrderLinkInputs = React.useRef("");
  const previousOrderLinkCustomer = React.useRef("");

  useEffect(() => {
    if (repunchSource) return;
    if (previousOrderLinkCustomer.current && previousOrderLinkCustomer.current !== orderLinkCustomerFingerprint) {
      setOrderLinkUrl("");
      setOrderLinkId("");
      setCopyStatus("Customer changed. Create a new 7-day link before sharing.");
    }
    previousOrderLinkCustomer.current = orderLinkCustomerFingerprint;
  }, [orderLinkCustomerFingerprint, repunchSource]);

  useEffect(() => {
    if (previousOrderLinkInputs.current && previousOrderLinkInputs.current !== orderLinkInputsFingerprint && orderLinkUrl) {
      setOrderLinkUrl("");
      setCopyStatus("Order details changed. Regenerate the existing 7-day link before sharing.");
    }
    previousOrderLinkInputs.current = orderLinkInputsFingerprint;
  }, [orderLinkInputsFingerprint, orderLinkUrl]);

  useEffect(() => () => {
    customerLookupRequestId.current += 1;
    customerLookupAbortController.current?.abort();
  }, []);

  const [copyNamePhoneChecked, setCopyNamePhoneChecked] = useState(false);

  // Compute total items in the cart (sum of quantities)
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Responsive design hook
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  // Fetch products on mount
  useEffect(() => {
    async function fetchProducts() {
      try {
        const response = await axios.get(
          `${checkoutApiOrigin}/api/shopify/products`
        );
        const availableProducts = withSellableInventory(response.data);
        setProducts(availableProducts);
        setFilteredProducts(availableProducts);
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    }
    fetchProducts();
  }, [checkoutApiOrigin]);

  // Filter products when searchQuery changes
  useEffect(() => {
    if (!repunchSource || !products.length || repunchPrefilled.current) return;
    repunchPrefilled.current = true;
    const unavailable = [];
    (repunchSource.products || []).forEach((item) => {
      const matches = products.flatMap((product) => product.variants
        .filter((variant) => item.variant_id ? String(variant.id) === String(item.variant_id) : item.sku && variant.sku === item.sku)
        .map((variant) => ({ product, variant })));
      const { product, variant } = matches.length === 1 ? matches[0] : {};
      if (!variant) { unavailable.push(item.title); return; }
      dispatch(addToCart({ product, variant, quantity: Math.max(1, Number(item.quantity) || 1) }));
    });
    if (unavailable.length) setPrefillWarning(`Unavailable products were not added: ${unavailable.join(", ")}. Choose replacements from the catalog.`);
  }, [products, repunchSource, dispatch]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredProducts(products);
    } else {
      const lowerQuery = searchQuery.toLowerCase();
      const matched = products.filter((p) =>
        p.title.toLowerCase().includes(lowerQuery)
      );
      setFilteredProducts(matched);
    }
  }, [searchQuery, products]);

  // Handle window resize for confetti
  useEffect(() => {
    function handleResize() {
      setConfettiSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Check if item (productId + variantId) is in cart
  const isItemInCart = (productId, variantId) => {
    return cart.some(
      (item) => item.product.id === productId && item.variant.id === variantId
    );
  };

  // ----- ORDERING SECTION -----
  const handleVariantChange = (productId, variantId) => {
    dispatch(
      setSelection({
        [productId]: {
          ...(selection[productId] || {}),
          variantId,
        },
      })
    );
  };

  const handleQuantityChange = (productId, quantity) => {
    dispatch(
      setSelection({
        [productId]: {
          ...(selection[productId] || {}),
          quantity,
        },
      })
    );
  };

  const handleAddToCart = (product) => {
    const { variantId, quantity } = selection[product.id] || {};
    const qty = quantity !== undefined ? quantity : 1;
    if (qty === 0) {
      alert("Please select a quantity greater than 0.");
      return;
    }
    const selectedVariant =
      product.variants.find((v) => v.id === variantId) || product.variants[0];
    dispatch(addToCart({ product, variant: selectedVariant, quantity: qty }));
  };

  // Remove from cart specifically in ordering section
  const handleRemoveFromCartInOrdering = (productId, variantId) => {
    const index = cart.findIndex(
      (item) => item.product.id === productId && item.variant.id === variantId
    );
    if (index !== -1) {
      dispatch(removeFromCart(index));
    }
  };

  const handleResetAll = () => {
    // 1. Clear Redux states
    dispatch(setSelection({}));
    // Remove all items from cart
    for (let i = cart.length - 1; i >= 0; i--) {
      dispatch(removeFromCart(i));
    }
    // Clear addresses & phone
    dispatch(setAddresses([]));
    dispatch(setPhoneNumber(repunchSource ? phoneNumber : ""));
    dispatch(setCustomerId(repunchSource ? customerId : ""));
    dispatch(setCustomerName(repunchSource ? customerName : ""));
    dispatch(setNewAddress(repunchSource ? { fullName: customerName, phone: phoneNumber } : {}));
    dispatch(setConfirmedAddress(null));
    dispatch(setAddressConfirmed(false));
    // Clear payment link & transaction
    dispatch(setRazorpayLink(""));
    dispatch(setTransactionId(""));
    // Reset a Repunch checkout back to its verified original-order defaults.
    repunchUserEdits.current = { payment: false, discount: false };
    dispatch(setPaymentMethod(repunchSource ? repunchDefaults?.paymentMethod || "Prepaid" : "Prepaid"));
    // Clear shipping
    dispatch(setShippingInput(""));
    dispatch(setShippingCost(0));
    // Clear the calculated discount until products are added back; the Repunch percentage is reapplied to the new cart.
    dispatch(setAppliedDiscount(0));
    const originalDiscountPercent = repunchSource && repunchDefaults?.appliedDiscount > 0
      ? repunchDefaults.discountPercent
      : null;
    if (originalDiscountPercent !== null && originalDiscountPercent !== undefined) {
      dispatch(setDiscountType("percentage"));
      dispatch(setDiscountValue(String(Number(originalDiscountPercent.toFixed(4)))));
    } else if (repunchSource && repunchDefaults?.appliedDiscount > 0) {
      dispatch(setDiscountType("amount"));
      dispatch(setDiscountValue(String(repunchDefaults.appliedDiscount)));
    } else {
      dispatch(setDiscountValue(""));
      dispatch(setDiscountType("percentage"));
    }

    // 2. Clear local states
    setNewCustomerFirstName("");
    setNewCustomerLastName("");
    setShowCreateCustomerPopup(false);
    setIsAddingCustomer(false);
    setCustomerPromptMessage("");
    setCustomerPopupError("");
    setCustomerLookupError("");
    setIsCheckingCustomer(false);
    customerLookupRequestId.current += 1;
    customerLookupAbortController.current?.abort();
    customerLookupAbortController.current = null;
    setAddressFetchMessage("");
    setSearchQuery("");
    setFilteredProducts(products); // Reset to the full product list
    setShowOrderSuccess(false);
    setOrderId(null);
    setOrderNotes("");
    setIsFutureOrder(false);
    setFutureOrderDate("");
    setFutureOrderId(null);
    setFutureOrderData(null);
    setActiveSection("ordering"); // Go back to first tab if you like
    setPartialPaidAmount("");
    setOrderLinkUrl("");
    setOrderLinkId("");
  };

  const handleNext = () => {
    setActiveSection("cart");
  };

  // ----- CART CALCULATIONS -----
  const calculateSubTotal = () =>
    cart.reduce((total, item) => total + item.variant.price * item.quantity, 0);

  const subTotal = roundMoney(calculateSubTotal());
  const finalTotal = roundMoney(subTotal + roundMoney(shippingCost) - roundMoney(appliedDiscount));
  const repunchDiscountCoversTotal = Boolean(repunchSource) && cart.length > 0 && appliedDiscount > 0 && finalTotal <= 0;

  useEffect(() => {
    if (!repunchSource || !repunchDefaults || repunchUserEdits.current.discount) return;
    const discount = repunchDefaults.discountPercent !== null
      ? subTotal * repunchDefaults.discountPercent / 100
      : Math.min(repunchDefaults.appliedDiscount, subTotal);
    dispatch(setAppliedDiscount(roundMoney(discount)));
  }, [dispatch, repunchDefaults, repunchSource, subTotal]);

  // ----- DISCOUNT LOGIC -----
  const handleOpenDiscountModal = () => {
    dispatch(setDiscountModalOpen(true));
  };

  const handleCloseDiscountModal = () => {
    dispatch(setDiscountModalOpen(false));
  };

  const handleApplyDiscount = () => {
    const numericValue = parseFloat(discountValue);
    if (isNaN(numericValue) || numericValue < 0) {
      alert("Please enter a valid positive number for discount.");
      return;
    }
    let discountAmount = 0;
    if (discountType === "amount") {
      discountAmount = numericValue;
    } else if (discountType === "percentage") {
      discountAmount = (subTotal * numericValue) / 100;
    }
    dispatch(setAppliedDiscount(roundMoney(discountAmount)));
    dispatch(setDiscountModalOpen(false));
  };

  // ----- SHIPPING LOGIC -----
  const handleApplyShipping = () => {
    const numericValue = parseFloat(shippingInput);
    if (isNaN(numericValue) || numericValue < 0) {
      alert("Please enter a valid positive shipping amount.");
      return;
    }
    dispatch(setShippingCost(numericValue));
  };

  // Add this helper function at the top of your file
  function standardizePhoneNumber(rawPhone) {
    let digits = rawPhone.replace(/\D/g, "");
    // If the number has 11 digits starting with '0', remove the leading '0'
    if (digits.length === 11 && digits.startsWith("0")) {
      digits = digits.slice(1);
    }
    return digits;
  }

  const isUsableShippingAddress = (address) => {
    if (!address || typeof address !== "object") return false;
    return Boolean(
      String(address.address1 || "").trim() &&
        String(address.city || "").trim() &&
        String(address.pincode || address.zip || "").trim()
    );
  };

  const mapShopifyAddresses = (customer = {}, fallbackPhone = "") => {
    const candidates = Array.isArray(customer.addresses) ? [...customer.addresses] : [];
    const defaultAddress = customer.default_address;
    if (defaultAddress?.id && !candidates.some((address) => String(address.id) === String(defaultAddress.id))) {
      candidates.unshift(defaultAddress);
    }
    const customerEmail = String(customer.email || "").trim();
    return candidates
      .filter(isUsableShippingAddress)
      .map((address) => ({
        id: address.id,
        customerId: customer.id,
        fullName: `${address.first_name || customer.first_name || ""} ${address.last_name || customer.last_name || ""}`.trim(),
        phone: address.phone || fallbackPhone,
        email: String(address.email || customerEmail).trim(),
        address1: address.address1 || "",
        address2: address.address2 || "",
        city: address.city || "",
        state: address.province || "",
        country: address.country || "",
        pincode: address.zip || "",
        valid: true,
      }));
  };


  // ----- PHONE CHECK & ADDRESSES -----
  const handleCheckPhone = async () => {
    if (repunchSource) return;
    const standardizedPhone = standardizePhoneNumber(phoneNumber);
    if (standardizedPhone.length !== 10) {
      setCustomerLookupError("Enter a valid 10-digit phone number, then try again.");
      return;
    }
    const previousLookupState = {
      addresses,
      addressCategory,
      selectedAddressIndex,
      customerId,
      customerName,
      confirmedAddress,
      addressConfirmed,
      paymentMethod,
      lastPaymentMethod,
    };
    const requestId = customerLookupRequestId.current + 1;
    customerLookupRequestId.current = requestId;
    customerLookupAbortController.current?.abort();
    const controller = new AbortController();
    customerLookupAbortController.current = controller;

    try {
      setIsCheckingCustomer(true);
      setCustomerLookupError("");
      setCustomerPromptMessage("");
      setCustomerPopupError("");
      setAddressFetchMessage("");

      const [ordersResult, customerResult] = await Promise.allSettled([
        axios.get(
          `${API_ORIGIN}/api/shopify/customer-orders?phone=${standardizedPhone}`,
          { signal: controller.signal }
        ),
        axios.get(
          `${checkoutApiOrigin}/api/shopify/customer?phone=${standardizedPhone}`,
          { signal: controller.signal }
        ),
      ]);

      if (
        controller.signal.aborted ||
        requestId !== customerLookupRequestId.current
      ) {
        return;
      }

      if (customerResult.status === "rejected") {
        throw customerResult.reason;
      }

      // Commit the new phone/customer state only after the required Shopify
      // customer lookup succeeds. A failed request therefore leaves the last
      // verified checkout state intact.
      dispatch(setPhoneNumber(standardizedPhone));
      setShowCreateCustomerPopup(false);
      setCustomerCountryCodeFix(null);

      let fetchedAddresses = [];
      if (ordersResult.status === "fulfilled") {
        const ordersRes = ordersResult.value;
        fetchedAddresses = Array.isArray(ordersRes.data.addresses)
          ? ordersRes.data.addresses.filter(isUsableShippingAddress)
          : [];
        if (["COD", "Prepaid", "Partial Paid"].includes(ordersRes.data.lastPaymentMethod)) {
          setLastPaymentMethod(ordersRes.data.lastPaymentMethod);
          dispatch(setPaymentMethod(ordersRes.data.lastPaymentMethod));
        } else {
          setLastPaymentMethod("");
          dispatch(setPaymentMethod("COD"));
        }
        dispatch(setAddresses(fetchedAddresses));

        if (fetchedAddresses.length === 0) {
          dispatch(setAddressCategory("new"));
          dispatch(setSelectedAddressIndex(null));
        } else {
          dispatch(setAddressCategory("existing"));
          dispatch(setSelectedAddressIndex(0));
        }
      } else {
        const addressErr = ordersResult.reason;
        console.error("Error fetching customer addresses:", addressErr);
        dispatch(setAddresses([]));
        dispatch(setAddressCategory("new"));
        dispatch(setSelectedAddressIndex(null));
        setLastPaymentMethod("");
        dispatch(setPaymentMethod("COD"));
        setAddressFetchMessage(
          "Could not load saved addresses right now. You can still check or add the customer name."
        );
      }

      const customerRes = customerResult.value;
      const customerData = customerRes.data;
      if (!fetchedAddresses.length && customerData?.id) {
        const customerAddresses = mapShopifyAddresses(customerData, standardizedPhone);
        if (customerAddresses.length) {
          fetchedAddresses = customerAddresses;
          dispatch(setAddresses(customerAddresses));
          dispatch(setAddressCategory("existing"));
          dispatch(setSelectedAddressIndex(0));
          setAddressFetchMessage("");
        }
      }
      if (customerData?.countryCodeFix) {
        setCustomerCountryCodeFix(customerData.countryCodeFix);
        dispatch(setCustomerId(""));
        dispatch(setCustomerName(""));
        setShowCreateCustomerPopup(true);
      } else if (customerData?.id) {
        const resolvedName = checkoutCustomerName(customerData, fetchedAddresses[0]);
        dispatch(setCustomerId(customerData.id));
        dispatch(setCustomerName(resolvedName));
        setShowCreateCustomerPopup(!resolvedName);
      } else {
        dispatch(setCustomerId(""));
        dispatch(setCustomerName(""));
        setShowCreateCustomerPopup(true);
      }
      lastVerifiedCustomerPhone.current = standardizedPhone;
    } catch (err) {
      if (
        controller.signal.aborted ||
        requestId !== customerLookupRequestId.current ||
        axios.isCancel(err) ||
        err?.code === "ERR_CANCELED"
      ) {
        return;
      }
      console.error("Error checking phone:", err);
      const sameVerifiedPhone =
        lastVerifiedCustomerPhone.current === standardizedPhone;
      if (sameVerifiedPhone) {
        dispatch(setAddresses(previousLookupState.addresses));
        dispatch(setAddressCategory(previousLookupState.addressCategory));
        dispatch(setSelectedAddressIndex(previousLookupState.selectedAddressIndex));
        dispatch(setCustomerId(previousLookupState.customerId));
        dispatch(setCustomerName(previousLookupState.customerName));
        dispatch(setConfirmedAddress(previousLookupState.confirmedAddress));
        dispatch(setAddressConfirmed(previousLookupState.addressConfirmed));
        dispatch(setPaymentMethod(previousLookupState.paymentMethod));
        setLastPaymentMethod(previousLookupState.lastPaymentMethod);
      } else {
        dispatch(setAddresses([]));
        dispatch(setAddressCategory("new"));
        dispatch(setSelectedAddressIndex(null));
        dispatch(setCustomerId(""));
        dispatch(setCustomerName(""));
        dispatch(setConfirmedAddress(null));
        dispatch(setAddressConfirmed(false));
        setLastPaymentMethod("");
      }
      setShowCreateCustomerPopup(false);
      setCustomerCountryCodeFix(null);
      setCustomerPromptMessage("");
      setCustomerPopupError("");
      setAddressFetchMessage("");
      const serverMessage =
        err?.response?.data?.message || err?.response?.data?.error;
      setCustomerLookupError(
        typeof serverMessage === "string" && serverMessage.trim()
          ? `${serverMessage.trim()} Please retry the Shopify customer check.`
          : "Shopify customer lookup could not be completed. Please retry."
      );
    } finally {
      if (requestId === customerLookupRequestId.current) {
        setIsCheckingCustomer(false);
        if (customerLookupAbortController.current === controller) {
          customerLookupAbortController.current = null;
        }
      }
    }
  };


  // New function to create a customer on Shopify
  const handleCreateCustomer = async () => {
    if (!phoneNumber) {
      setCustomerPopupError("Please enter phone number.");
      return;
    }
    if (!newCustomerFirstName || !newCustomerLastName) {
      setCustomerPopupError("Please enter both first name and last name.");
      return;
    }
    try {
      setIsAddingCustomer(true);
      setCustomerPopupError("");
      const response = await axios.post(
        `${checkoutApiOrigin}/api/shopify/create-customer`,
        {
          phone: phoneNumber,
          ...(customerId ? { customerId } : {}),
          first_name: newCustomerFirstName,
          last_name: newCustomerLastName,
        }
      );
      if (response.data.customer) {
        dispatch(setCustomerId(""));
        dispatch(setCustomerName(""));
        setShowCreateCustomerPopup(false);
        setNewCustomerFirstName("");
        setNewCustomerLastName("");
        setCustomerPromptMessage("Customer saved on Shopify. Click Check again.");
      }
    } catch (error) {
      console.error("Error creating customer:", error);
      setCustomerPopupError(
        error?.response?.data?.message || "Error creating customer."
      );
    } finally {
      setIsAddingCustomer(false);
    }
  };

  const handleUpdateCustomerCountryCode = async () => {
    if (!customerCountryCodeFix?.customerId) {
      setCustomerPopupError("No matching Shopify customer found for country code update.");
      return;
    }

    try {
      setIsUpdatingCustomerPhone(true);
      setCustomerPopupError("");

      const response = await axios.put(
        `${checkoutApiOrigin}/api/shopify/customer-phone-country-code`,
        {
          customerId: customerCountryCodeFix.customerId,
          phone: phoneNumber,
        }
      );

      const selectedCustomer = response.data?.customer;
      if (selectedCustomer?.id) {
        dispatch(setCustomerId(selectedCustomer.id));
        dispatch(
          setCustomerName(
            `${selectedCustomer.first_name || ""} ${
              selectedCustomer.last_name || ""
            }`.trim()
          )
        );
      }

      const updatedPhone =
        response.data?.updatedPhone || customerCountryCodeFix.suggestedPhone;
      if (updatedPhone) {
        const updatedLastTen = updatedPhone.replace(/\D/g, "").slice(-10);
        dispatch(setAddresses(addresses.map((address) => {
          const addressLastTen = String(address.phone || "").replace(/\D/g, "").slice(-10);
          return addressLastTen === updatedLastTen
            ? { ...address, phone: updatedPhone }
            : address;
        })));
        if (confirmedAddress) {
          const confirmedLastTen = String(confirmedAddress.phone || "").replace(/\D/g, "").slice(-10);
          if (confirmedLastTen === updatedLastTen) {
            dispatch(setConfirmedAddress({ ...confirmedAddress, phone: updatedPhone }));
          }
        }
      }

      setShowCreateCustomerPopup(false);
      setCustomerCountryCodeFix(null);
      setCustomerPromptMessage(
        response.data?.usedExistingCustomer
          ? "The existing Shopify customer with this +91 number has been selected."
          : "Customer phone updated to +91. Click Check again."
      );
    } catch (error) {
      console.error("Error updating customer phone:", error);
      setCustomerPopupError(
        error?.response?.data?.message || "Error updating customer phone."
      );
    } finally {
      setIsUpdatingCustomerPhone(false);
    }
  };

  const handleCloseCreateCustomerPopup = () => {
    if (isAddingCustomer || isUpdatingCustomerPhone) return;
    setShowCreateCustomerPopup(false);
    setCustomerPopupError("");
    setCustomerCountryCodeFix(null);
  };

  const handleSelectAddress = (index) => {
    dispatch(setSelectedAddressIndex(index));
  };

  // Update new address form fields
  const handleNewAddressChange = (field, value) => {
    if (repunchSource && ["fullName", "phone"].includes(field)) return;
    dispatch(setNewAddress({ [field]: value }));
  };

  // Copy address logic
  const handleCopyAddress = async () => {
    let addressString = "";
    if (addressCategory === "existing" && selectedAddressIndex !== null) {
      const addr = addresses[selectedAddressIndex];
      addressString = `${addr.fullName}, ${addr.address1}, ${addr.address2}, ${addr.city}, ${addr.state}, ${addr.country}, ${addr.pincode}`;
    } else {
      addressString = `${newAddress.fullName}, ${newAddress.address1}, ${newAddress.address2}, ${newAddress.city}, ${newAddress.state}, ${newAddress.country}, ${newAddress.pincode}`;
    }
    const copied = await copyToClipboardSafely(addressString);
    setCopyStatus(copied ? "Address copied." : "Copy blocked by browser permissions.");
  };

  // Check if user has selected or filled an address
  const isAddressSelectedOrFilled = () => {
    if (addressCategory === "existing") {
      return (selectedAddressIndex !== null &&
        selectedAddressIndex !== undefined &&
        addresses[selectedAddressIndex] &&
        isUsableShippingAddress(addresses[selectedAddressIndex])
      );
    } else if (addressCategory === "new") {
      return (
        newAddress.fullName.trim() !== "" &&
        newAddress.address1.trim() !== "" &&
        newAddress.city.trim() !== "" &&
        newAddress.pincode.trim() !== ""
      );
    }
    return false;
  };

  const handleConfirmAddress = () => {
    if (!isAddressSelectedOrFilled()) return;

    let finalAddr = null;
    if (addressCategory === "existing" && selectedAddressIndex !== null) {
      finalAddr = { ...addresses[selectedAddressIndex], valid: true };
    } else {
      finalAddr = { ...newAddress, valid: true };
    }
    if (repunchSource) finalAddr = { ...finalAddr, fullName: customerName, phone: phoneNumber };
    dispatch(setConfirmedAddress(finalAddr));
    dispatch(setAddressConfirmed(true));
  };

  const handleEditAddress = (index) => {
    // Only allow edit if that address is selected
    setEditingAddressIndex(index);
    setEditAddressData({ ...addresses[index] });
  };

  const handleChangeEditAddress = (field, value) => {
    if (repunchSource && ["fullName", "phone"].includes(field)) return;
    setEditAddressData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveEditedAddress = async (index) => {
    try {
      if (!customerId) {
        alert("Please check phone or create a customer first.");
        return;
      }
      const addressToUpdate = addresses[index];
      if (!addressToUpdate?.id) {
        alert("This address does not have a Shopify ID.");
        return;
      }

      // Parse first and last name from fullName (for Shopify)
      const fullNameParts = editAddressData.fullName.trim().split(" ");
      const first_name = fullNameParts.shift() || "";
      const last_name = fullNameParts.join(" ");

      await axios.put(`${checkoutApiOrigin}/api/shopify/customer-address`, {
        customerId: addressToUpdate.customerId || customerId,
        addressId: addressToUpdate.id,
        first_name,
        last_name,
        phone: editAddressData.phone || phoneNumber,
        address1: editAddressData.address1,
        address2: editAddressData.address2,
        city: editAddressData.city,
        province: editAddressData.state,
        country: editAddressData.country,
        zip: editAddressData.pincode,
      });

      // Update the Redux addresses state locally:
      const updatedAddresses = [...addresses];
      updatedAddresses[index] = { ...editAddressData };
      dispatch(setAddresses(updatedAddresses));

      // Clear editing state
      setEditingAddressIndex(null);
      setEditAddressData({});
    } catch (err) {
      console.error("Error updating address:", err);
      alert("Error updating address on Shopify.");
    }
  };

  // ----- PAYMENT & ORDER CREATION -----
  const handleGeneratePaymentLink = async () => {
    try {
      const total = Math.max(0, Number(finalTotal || 0));

      const isPartial = paymentMethod === "Partial Paid";
      const partialAmt = Number(partialPaidAmount || 0);

      // ✅ validations for partial
      if (isPartial) {
        if (!partialAmt || partialAmt <= 0) {
          alert("Please enter partial paid amount.");
          return;
        }
        if (partialAmt >= total) {
          alert("Partial amount must be less than total amount.");
          return;
        }
      }

      const amountToCharge = isPartial ? partialAmt : total;

      const response = await axios.post(
        `${checkoutApiOrigin}/api/razorpay/create-payment-link`,
        {
          amount: Number(amountToCharge.toFixed(2)),
          currency: "INR",
          customer: {
            name: confirmedAddress?.fullName || "Customer Name",
            email: confirmedAddress?.email || "customer@example.com",
            contact: phoneNumber || "1234567890",
          },
        }
      );

      dispatch(setRazorpayLink(response.data.paymentLink));
    } catch (error) {
      console.error("Error generating payment link:", error);
    }
  };

  const handleCreateOrderLink = async () => {
    if (repunchSource) return;
    if (isFutureOrder) {
      setCopyStatus("7-day links are available for immediate orders only. Use Create Order for future-date orders.");
      return;
    }
    if (!cart.length || !confirmedAddress || !paymentMethod) return;
    const partialAmount = Number(partialPaidAmount || 0);
    if (paymentMethod === "Partial Paid" && (partialAmount <= 0 || partialAmount >= Number(finalTotal || 0))) {
      alert("Partial payment must be greater than Rs 0 and below the order total.");
      return;
    }
    setCreatingOrderLink(true);
    try {
      const payload = {
        customer: {
          name: confirmedAddress.fullName || customerName || "",
          phone: phoneNumber || "",
          customerId: customerId || "",
        },
        shippingAddress: {
          name: confirmedAddress.fullName || customerName || "",
          phone: phoneNumber || "",
          address1: confirmedAddress.address1 || "",
          address2: confirmedAddress.address2 || "",
          city: confirmedAddress.city || "",
          province: confirmedAddress.state || "",
          zip: confirmedAddress.pincode || "",
          country: confirmedAddress.country || "India",
        },
        cartItems: cart.map((item) => ({
          variantId: String(item.variant.id),
          productTitle: item.product.title,
          variantTitle: item.variant.title,
          image: item.product.image?.src || item.product.image || "",
          unitPrice: Number(item.variant.price || 0),
          quantity: Number(item.quantity || 1),
        })),
        shippingCharge: Number(shippingCost || 0),
        discountType: discountType === "percentage" ? "percentage" : "amount",
        // Keep the discount's original unit. appliedDiscount is the calculated rupee amount.
        discountValue: Number(
          (discountType === "percentage" ? discountValue : appliedDiscount) || 0
        ),
        paymentMode: paymentMethod,
        partialPayment: paymentMethod === "COD"
          ? { type: "percentage", value: 5 }
          : { type: "amount", value: partialAmount },
        utm: getOrderLinkUtm(),
      };
      const response = orderLinkId
        ? await axios.post(`${API_ORIGIN}/api/order-links/${orderLinkId}/regenerate`, payload, { withCredentials: true })
        : await axios.post(`${API_ORIGIN}/api/order-links`, payload, { withCredentials: true });
      setOrderLinkId(response.data?.orderLink?.id || orderLinkId);
      setOrderLinkUrl(response.data?.url || "");
      setCopyStatus("7-day order link created. No Shopify order was placed.");
    } catch (error) {
      alert(error?.response?.data?.message || "Failed to create order link.");
    } finally {
      setCreatingOrderLink(false);
    }
  };

  const sendOrderLinkOnWhatsApp = async () => {
    if (!orderLinkUrl) return;
    const orderLinkToken = orderLinkUrl.split("/order-link/")[1]?.split(/[?#]/)[0] || "";
    const params = new URLSearchParams({
      phone: phoneNumber || "",
      template: "order_link_confirmation",
      templateParam1: confirmedAddress?.fullName || customerName || "there",
      templateParam2: loggedInAgentName || "your Muditam wellness expert",
      templateButtonParam1: orderLinkToken,
    });
    window.location.assign(`/whatsaap/chat?${params.toString()}`);
  };



  const handleCreateOrder = async () => {
    if (repunchSource && (submittingRepunch.current || repunchLocked)) return;
    if (repunchSource) {
      submittingRepunch.current = true;
      setRepunchError("");
      onBusyChange?.(true);
    }
    setTransactionIdError("");
    setIsOrderLoading(true);

    const { firstName, lastName } = splitCustomerName(confirmedAddress?.fullName);

    const shippingAddress = {
      firstName,
      lastName,
      address1: confirmedAddress?.address1 || "",
      address2: confirmedAddress?.address2 || "",
      city: confirmedAddress?.city || "",
      province: confirmedAddress?.state || "",
      country: confirmedAddress?.country || "India",
      zip: confirmedAddress?.pincode || "",
      phone: phoneNumber || "",
    };

    const billingAddress = billingSameAsShipping
      ? { ...shippingAddress }
      : {
        firstName,
        lastName,
        address1: confirmedAddress?.address1 || "",
        address2: confirmedAddress?.address2 || "",
        city: confirmedAddress?.city || "",
        province: confirmedAddress?.state || "",
        country: confirmedAddress?.country || "India",
        zip: confirmedAddress?.pincode || "",
      };

    const paymentStatus = paymentMethod === "Prepaid" ? "paid" : "COD";
    const orderData = {
      cartItems: cart.map((item) => ({
        variantId: item.variant.id,
        quantity: item.quantity,
      })),
      shippingAddress,
      billingAddress,
      paymentStatus,

      // ✅ NEW: tell backend which mode
      paymentMode: paymentMethod, // "Prepaid" | "COD" | "Partial Paid"
      partialPaidAmount:
        paymentMethod === "Partial Paid" ? Number(partialPaidAmount || 0) : 0,

      // ✅ NEW: useful for backend validations/remaining calculation
      orderTotal: Math.max(0, roundMoney(finalTotal)),

      transactionId: transactionId || "",
      customerId: customerId,
      shippingCost: roundMoney(shippingCost),
      appliedDiscount: roundMoney(appliedDiscount),
      discountType,
      discountPercent:
        discountType === "percentage" ? Number(discountValue) || 0 : 0,
    };

    try {
      if (repunchSource) {
        const response = await axios.post(`${API_ORIGIN}/api/repunch-orders/${repunchSource._id}`, orderData, { withCredentials: true });
        setRepunchLocked(true);
        onOrderCreated?.(response.data.order);
        return;
      }
      if (isFutureOrder) {
        if (!futureOrderDate) {
          alert("Please select a future delivery date.");
          return;
        }

        const cartDetails = cart.map((item) => ({
          productId: String(item.product?.id || ""),
          variantId: String(item.variant?.id || ""),
          title: item.product?.title || "",
          variantTitle: item.variant?.title || "",
          sku: item.variant?.sku || item.product?.sku || "",
          quantity: Number(item.quantity || 0),
          price: Number(item.variant?.price || 0),
        }));

        const response = await axios.post(
          `${API_ORIGIN}/api/future-orders`,
          {
            scheduledDate: futureOrderDate,
            customerName: confirmedAddress?.fullName || customerName || "",
            phoneNumber: phoneNumber || "",
            orderData,
            cartDetails,
            orderDetails: {
              agentName: loggedInAgentName,
            },
          },
          { headers: getSessionUserHeaders(), withCredentials: true }
        );

        setFutureOrderId(response.data?.order?._id || null);
        setFutureOrderData(response.data?.order || null);
        setOrderId(null);
        setShowOrderSuccess(true);
        return;
      }

      const response = await axios.post(
        `${checkoutApiOrigin}/api/shopify/create-order`,
        orderData
      );
      // Capture order id from Shopify response
      const createdOrder = response.data.order;
      setOrderId(createdOrder.id);
      // Show the success popup (manual close via cross icon)
      setShowOrderSuccess(true);
    } catch (error) {
      console.error("Error placing order:", error);
      if (repunchSource) {
        setRepunchError(error.response?.data?.message || "Unable to confirm the repunch. Refresh the order list before trying again.");
        const outcomeFlag = error.response?.data?.orderOutcomeUncertain;
        if (!error.response || outcomeFlag === true || (outcomeFlag === undefined && error.response.status === 409)) setRepunchLocked(true);
        onRepunchError?.();
      } else {
        // Surface the server's reason. Without this the drawer failed silently
        // and agents saw nothing but a console error.
        const serverMessage =
          error.response?.data?.error ||
          error.response?.data?.message ||
          error.message;
        // Shown inline under the Transaction ID field, which is what the agent
        // has to change. No banner.
        setTransactionIdError(
          typeof serverMessage === "string" && serverMessage.trim()
            ? serverMessage
            : "Unable to create the order. Please retry, and do not submit the same payment twice."
        );
      }
    } finally {
      setIsOrderLoading(false);
      if (repunchSource) { submittingRepunch.current = false; onBusyChange?.(false); }
    }
  };


  const handleAddNotesClick = async () => {
    if (futureOrderId) {
      if (!orderNotes.trim()) {
        alert("Please enter a note.");
        return;
      }
      try {
        const response = await axios.patch(
          `${API_ORIGIN}/api/future-orders/${futureOrderId}/note`,
          { note: orderNotes },
          { headers: getSessionUserHeaders(), withCredentials: true }
        );
        setFutureOrderData(response.data?.order || futureOrderData);
        setNotesMessage("Notes added.");
        setOrderNotes("");
        setShowOrderSuccess(false);
        setTimeout(() => {
          setShowOrderDetailsPopup(true);
        }, 500);
      } catch (error) {
        console.error("Error adding future order notes:", error);
        alert("Error adding notes.");
      }
      return;
    }

    if (!orderId) {
      alert("Order id is missing.");
      return;
    }
    if (!orderNotes.trim()) {
      alert("Please enter a note.");
      return;
    }
    try {
      await axios.post(
        `${checkoutApiOrigin}/api/shopify/update-order-note`,
        {
          orderId,
          note: orderNotes,
        }
      );
      setNotesMessage("Notes added.");
      setOrderNotes("");
      // Close the order success popup first:
      setShowOrderSuccess(false);
      // Then trigger the Order Details popup after a short delay:
      setTimeout(() => {
        setShowOrderDetailsPopup(true);
      }, 500);
    } catch (error) {
      console.error("Error adding notes:", error);
      alert("Error adding notes.");
    }
  };


  // Increase/Decrease quantity in the Cart
  const handleIncreaseQuantity = (index) => {
    const item = cart[index];
    dispatch(
      updateCartItemQuantity({
        index,
        quantity: item.quantity + 1,
      })
    );
  };

  const handleDecreaseQuantity = (index) => {
    const item = cart[index];
    if (item.quantity > 1) {
      dispatch(
        updateCartItemQuantity({
          index,
          quantity: item.quantity - 1,
        })
      );
    }
  };

  useEffect(() => {
    if (copyNamePhoneChecked) {
      // Copy from phoneNumber & customerName to newAddress
      dispatch(
        setNewAddress({
          fullName: customerName || "",
          phone: phoneNumber || "",
        })
      );
    }
  }, [copyNamePhoneChecked, dispatch, phoneNumber, customerName]);

  // Function to close the order success popup manually
  const handleCloseOrderPopup = () => {
    setShowOrderSuccess(false);
  };

  const handleCloseOrderDetailsPopup = () => {
    setShowOrderDetailsPopup(false);
    if (futureOrderId) {
      handleResetAll();
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <Box
        sx={{
          width: isMobile ? "100%" : 350,
          p: 2,
          backgroundColor: "background.paper",
          position: "relative",
        }}
      >
        {repunchSource && <Box sx={{ mb: 2 }}>
          <Typography variant="h6">Repunch Order</Typography>
          <Typography variant="body2">Original RTO: <strong>{repunchSource.orderName}</strong></Typography>
          <Typography variant="caption" color="text.secondary">Review products, address, discount and payment before placing the replacement. Use the existing discount control to set the required amount, including ₹1.</Typography>
          <Alert severity="info" sx={{ mt: 1 }}>
            {repunchIdentityLoading
              ? "Checking original order defaults. Payment or discount edits you make now will be kept."
              : repunchDefaults
                ? `From original order: ${repunchDefaults.paymentMethod || "payment mode unavailable"} · ${repunchDefaults.appliedDiscount > 0 ? repunchDefaults.discountPercent !== null ? `${Number(repunchDefaults.discountPercent.toFixed(4))}% discount` : `₹${repunchDefaults.appliedDiscount.toFixed(2)} discount` : "no discount"}. Verify before placing.`
                : "Original payment and discount defaults could not be loaded. Check them before placing."}
          </Alert>
          {prefillWarning && <Alert severity="warning" sx={{ mt: 1 }}>{prefillWarning}</Alert>}
        </Box>}
        {/* Section Tabs + always-visible Delete icon */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 2,
          }}
        >
          <Box sx={{ display: "flex", flex: 1 }}>
            {["ordering", "cart", "payment"].map((section) => {
              let label = section.charAt(0).toUpperCase() + section.slice(1);
              if (section === "cart") {
                label += ` (${totalItems})`;
              }
              const button = (
                <Button
                  key={section}
                  variant={activeSection === section ? "contained" : "text"}
                  color="primary"
                  onClick={() => {
                    if (section === "payment" && totalItems === 0) {
                      setShakeCart(true);
                      setTimeout(() => setShakeCart(false), 500);
                    } else {
                      setActiveSection(section);
                    }
                  }}
                  sx={{ ...buttonStyle, flex: 1, mx: 0.5 }}
                >
                  {label}
                </Button>
              );
              if (section === "cart") {
                return (
                  <motion.div
                    key={section}
                    animate={shakeCart ? { x: [0, -10, 10, -10, 10, 0] } : {}}
                    transition={{ duration: 0.5 }}
                  >
                    {button}
                  </motion.div>
                );
              }
              return button;
            })}
          </Box>

          {/* Delete icon that resets all states */}
          <IconButton
            size="small"
            color="error"
            aria-label="Reset checkout"
            onClick={handleResetAll}
            disabled={Boolean(repunchSource) && isOrderLoading}
            sx={{ ml: 1 }}
          >
            <DeleteIcon />
          </IconButton>
        </Box>

        <Divider sx={{ my: 2 }} />

        {/* ORDERING SECTION */}
        {activeSection === "ordering" && (
          <motion.div
            variants={fadeUpVariants}
            initial="hidden"
            animate="visible"
            transition={{ duration: 0.5 }}
          >
            <Box>
              <Box sx={{ mb: 2 }}>
                <TextField
                  fullWidth
                  variant="outlined"
                  placeholder="Search product by SKU"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                  sx={{
                    borderRadius: 2,
                    "& .MuiOutlinedInput-root": { paddingRight: 0 },
                  }}
                  size="small"
                />
              </Box>
              {filteredProducts.map((product) => {
                const defaultVariantId = product.variants[0]?.id || "";
                const currentSelection = selection[product.id] || {};
                const currentVariantId =
                  currentSelection.variantId || defaultVariantId;
                const currentQuantity =
                  currentSelection.quantity !== undefined
                    ? currentSelection.quantity
                    : 1;
                const selectedVariant =
                  product.variants.find((v) => v.id === currentVariantId) ||
                  product.variants[0];

                return (
                  <motion.div
                    key={product.id}
                    variants={fadeUpVariants}
                    initial="hidden"
                    animate="visible"
                    transition={{ duration: 0.5, delay: 0.1 }}
                  >
                    <Card
                      sx={{
                        mb: 2,
                        transition: "transform 0.3s",
                        "&:hover": { transform: "scale(1.02)" },
                        padding: 1,
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center" }}>
                        <CardMedia
                          component="img"
                          sx={{
                            width: 80,
                            height: 80,
                            objectFit: "contain",
                            m: 1,
                          }}
                          image={product.image?.src}
                          alt={product.title}
                        />
                        <CardContent sx={{ p: 1, flex: 1 }}>
                          <Typography
                            variant="h6"
                            sx={{ fontSize: "0.9rem" }}
                          >
                            {product.title}
                          </Typography>
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              mt: 1,
                            }}
                          >
                            <Typography
                              variant="subtitle2"
                              sx={{ mr: 1 }}
                            >
                              Size:
                            </Typography>
                            <Select
                              size="small"
                              value={currentVariantId}
                              onChange={(e) =>
                                handleVariantChange(
                                  product.id,
                                  e.target.value
                                )
                              }
                              sx={{ minWidth: 100 }}
                            >
                              {product.variants.map((variant) => (
                                <MenuItem key={variant.id} value={variant.id}>
                                  {variant.title}
                                </MenuItem>
                              ))}
                            </Select>
                          </Box>
                          <Typography variant="h6" sx={{ mt: 1 }}>
                            ₹{selectedVariant.price}
                          </Typography>
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              mt: 1,
                            }}
                          >
                            <Typography sx={{ mr: 1 }}>Qty:</Typography>
                            <Select
                              size="small"
                              value={currentQuantity}
                              onChange={(e) =>
                                handleQuantityChange(
                                  product.id,
                                  parseInt(e.target.value)
                                )
                              }
                            >
                              {Array.from({ length: 5 }, (_, i) => i + 1).map(
                                (num) => (
                                  <MenuItem key={num} value={num}>
                                    {num}
                                  </MenuItem>
                                )
                              )}
                            </Select>
                          </Box>
                        </CardContent>
                      </Box>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          p: 2,
                          backgroundColor: "#f9f9f9",
                        }}
                      >
                        <Typography variant="subtitle2">
                          {currentQuantity} item selected
                        </Typography>
                        <Box>
                          {isItemInCart(product.id, currentVariantId) ? (
                            <Button
                              variant="contained"
                              color="error"
                              sx={{ ...buttonStyle, mr: 1 }}
                              onClick={() =>
                                handleRemoveFromCartInOrdering(
                                  product.id,
                                  currentVariantId
                                )
                              }
                            >
                              Delete
                            </Button>
                          ) : (
                            <Button
                              variant="contained"
                              color="primary"
                              startIcon={<AddShoppingCartIcon />}
                              sx={{ ...buttonStyle, mr: 1 }}
                              onClick={() => handleAddToCart(product)}
                            >
                              Add
                            </Button>
                          )}
                          <IconButton
                            color="primary"
                            onClick={handleNext}
                          >
                            <ArrowForwardIosIcon />
                          </IconButton>
                        </Box>
                      </Box>
                    </Card>
                  </motion.div>
                );
              })}
            </Box>
          </motion.div>
        )}

        {/* CART SECTION */}
        {activeSection === "cart" && (
          <motion.div
            variants={fadeUpVariants}
            initial="hidden"
            animate="visible"
            transition={{ duration: 0.5 }}
          >
            <Box>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Your Cart
              </Typography>

              {/* Cart Items with images, quantity +/- and delete icon */}
              {cart.map((item, idx) => (
                <Box
                  key={idx}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    mb: 2,
                    borderBottom: "1px solid #ccc",
                    pb: 1,
                  }}
                >
                  {/* Product Image */}
                  <Box sx={{ width: 60, height: 60, mr: 1 }}>
                    <img
                      src={item.product.image?.src}
                      alt={item.product.title}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                      }}
                    />
                  </Box>

                  {/* Title, variant, quantity controls */}
                  <Box sx={{ flex: 1 }}>
                    {/* Show the product title and "x{quantity}" */}
                    <Typography variant="body1" sx={{ fontWeight: 500 }}>
                      {item.product.title} x{item.quantity}
                    </Typography>
                    <Typography variant="caption">{item.variant.title}</Typography>

                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        mt: 1,
                        gap: 1,
                      }}
                    >
                      <IconButton size="small" onClick={() => handleDecreaseQuantity(idx)}>
                        <RemoveIcon />
                      </IconButton>
                      <Typography>{item.quantity}</Typography>
                      <IconButton size="small" onClick={() => handleIncreaseQuantity(idx)}>
                        <AddIcon />
                      </IconButton>
                    </Box>
                  </Box>

                  {/* Price and Delete */}
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                    }}
                  >
                    <Typography>₹{(item.variant.price * item.quantity).toFixed(2)}</Typography>
                    <IconButton size="small" onClick={() => dispatch(removeFromCart(idx))}>
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                </Box>
              ))}


              {/* Apply Discount Button */}
              <Divider sx={{ my: 2 }} />
              <Button
                variant="contained"
                onClick={handleOpenDiscountModal}
                sx={{ ...buttonStyle, mb: 2 }}
              >
                Apply Discount
              </Button>

              {/* Discount Popup */}
              {discountModalOpen && (
                <Box
                  sx={{
                    position: "absolute",
                    top: isMobile ? 120 : 120,
                    left: 0,
                    width: isMobile ? "100%" : 350,
                    backgroundColor: "#fff",
                    border: "1px solid #ccc",
                    borderRadius: 1,
                    p: 2,
                    zIndex: 9999,
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      mb: 2,
                    }}
                  >
                    <Typography
                      variant="h6"
                      sx={{ fontSize: "1rem" }}
                    >
                      Add Discount
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={handleCloseDiscountModal}
                    >
                      <CloseIcon />
                    </IconButton>
                  </Box>
                  
                  <Box
                    sx={{
                      display: "flex",
                      gap: 1,
                      mb: 2,
                    }}
                  >
                    <Select
                      fullWidth
                      size="small"
                      value={discountType}
                      onChange={(e) => {
                        if (repunchSource) repunchUserEdits.current.discount = true;
                        dispatch(setDiscountType(e.target.value));
                      }}
                    >
                      <MenuItem value="amount">Amount</MenuItem>
                      <MenuItem value="percentage">
                        Percentage
                      </MenuItem>
                    </Select>

                    <TextField
                      size="small"
                      fullWidth
                      type="number"
                      value={discountValue}
                      onChange={(e) => {
                        if (repunchSource) repunchUserEdits.current.discount = true;
                        dispatch(setDiscountValue(e.target.value));
                      }}
                      placeholder={
                        discountType === "amount"
                          ? "Discount (₹)"
                          : "Discount (%)"
                      }
                    />
                  </Box>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: 2,
                    }}
                  >
                    <Button
                      variant="text"
                      onClick={handleCloseDiscountModal}
                      sx={buttonStyle}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      onClick={handleApplyDiscount}
                      sx={buttonStyle}
                    >
                      Apply
                    </Button>
                  </Box>
                </Box>
              )}

              {/* Shipping Charges */}
              <Typography>
                Shipping Charges
              </Typography>
              <Box
                display="flex"
                alignItems="center"
                mt={1}
                mb={2}
              >
                <TextField
                  label="Shipping"
                  type="number"
                  value={shippingInput}
                  onChange={(e) =>
                    dispatch(
                      setShippingInput(e.target.value)
                    )
                  }
                  sx={{ mr: 1 }}
                  size="small"
                />
                <Button
                  variant="contained"
                  onClick={handleApplyShipping}
                  sx={buttonStyle}
                >
                  Apply
                </Button>
              </Box>

              {/* Cart Summary */}
              <Typography>
                Sub-Total: ₹{subTotal.toFixed(2)}
              </Typography>
              <Typography>Tax: ₹0.00</Typography>
              <Typography>
                Discount: -₹
                {appliedDiscount > 0
                  ? appliedDiscount.toFixed(2)
                  : 0}
              </Typography>
              <Typography>
                Shipping: ₹{shippingCost.toFixed(2)}
              </Typography>
              <Typography variant="h6" sx={{ mt: 1 }}>
                Total: ₹
                {finalTotal < 0
                  ? 0
                  : finalTotal.toFixed(2)}
              </Typography>

              <Button
                variant="contained"
                color="primary"
                sx={{ ...buttonStyle, mt: 2 }}
                onClick={() => {
                  if (cart.length === 0) {
                    setShakeCart(true);
                    setTimeout(() => setShakeCart(false), 500);
                  } else {
                    setActiveSection("payment");
                  }
                }}
              >
                Next
              </Button>
            </Box>
          </motion.div>
        )}

        {/* PAYMENT SECTION */}
        {activeSection === "payment" && (
          <motion.div
            variants={fadeUpVariants}
            initial="hidden"
            animate="visible"
            transition={{ duration: 0.5 }}
          >
            <Box>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Payment Options
              </Typography>
              {repunchSource && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Customer name and phone are locked to the original RTO order.</Typography>}
              <Box sx={{ display: "flex", mb: 2 }}>
                <TextField
                  label="Enter Mobile Number"
                  InputProps={{ readOnly: Boolean(repunchSource) }}
                  variant="outlined"
                  value={phoneNumber}
                  onChange={(e) =>
                    !repunchSource && dispatch(
                      setPhoneNumber(e.target.value)
                    )
                  }
                  sx={{ mr: 1 }}
                  size="small"
                />
                <Button
                  variant="contained"
                  onClick={handleCheckPhone}
                  disabled={Boolean(repunchSource) || isCheckingCustomer}
                  sx={buttonStyle}
                >
                  {isCheckingCustomer ? (
                    <>
                      <CircularProgress size={16} color="inherit" sx={{ mr: 1 }} />
                      Checking...
                    </>
                  ) : (
                    "Check"
                  )}
                </Button>
              </Box>

              {customerLookupError && (
                <Alert
                  severity="error"
                  sx={{ mb: 2 }}
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      onClick={handleCheckPhone}
                      disabled={isCheckingCustomer}
                    >
                      Retry
                    </Button>
                  }
                >
                  {customerLookupError}
                </Alert>
              )}

              {customerPromptMessage && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2">{customerPromptMessage}</Typography>
                </Box>
              )}

              {addressFetchMessage && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" color="warning.main">
                    {addressFetchMessage}
                  </Typography>
                </Box>
              )}

              {(customerId || repunchSource) && customerName && (
                <Box sx={{ mb: 2 }}>
                  <TextField
                    label="Customer Name"
                    fullWidth
                    value={customerName}
                    InputProps={{
                      readOnly: true,
                    }}
                    sx={{ mb: 1 }}
                    size="small"
                  />
                  <TextField
                    label="Customer ID"
                    fullWidth
                    value={repunchIdentityLoading ? "Checking original order…" : customerId}
                    InputProps={{
                      readOnly: true,
                    }}
                    size="small"
                  />
                </Box>
              )}

              <FormControlLabel
                control={
                  <Checkbox
                    checked={billingSameAsShipping}
                    onChange={(e) =>
                      dispatch(
                        setBillingSameAsShipping(
                          e.target.checked
                        )
                      )
                    }
                  />
                }
                label="Billing & shipping address is same"
              />

              <Dialog
                open={showCreateCustomerPopup}
                onClose={handleCloseCreateCustomerPopup}
                fullWidth
                maxWidth="xs"
              >
                <DialogTitle>Customer name not found on Shopify</DialogTitle>
                <DialogContent>
                  {customerCountryCodeFix ? (
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ mb: 1 }}>
                        {customerCountryCodeFix.usesExistingCustomer
                          ? `This number has a legacy ${customerCountryCodeFix.currentPhone} profile. A separate ${customerCountryCodeFix.suggestedPhone} customer already exists, so it will be selected while retaining the saved address.`
                          : `This customer exists on Shopify with ${customerCountryCodeFix.currentPhone}. Update it to ${customerCountryCodeFix.suggestedPhone}, then click Check again.`}
                      </Typography>
                    </Box>
                  ) : (
                    <Typography variant="body2" sx={{ mb: 2 }}>
                      Add the customer name, then click Check again to continue.
                    </Typography>
                  )}
                  <TextField
                    label="First Name"
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newCustomerFirstName}
                    onChange={(e) => setNewCustomerFirstName(e.target.value)}
                  />
                  <TextField
                    label="Last Name"
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newCustomerLastName}
                    onChange={(e) => setNewCustomerLastName(e.target.value)}
                  />
                  {customerPopupError && (
                    <Typography color="error" variant="body2" sx={{ mt: 1 }}>
                      {customerPopupError}
                    </Typography>
                  )}
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                  <Button
                    onClick={handleCloseCreateCustomerPopup}
                    disabled={isAddingCustomer || isUpdatingCustomerPhone}
                    sx={buttonStyle}
                  >
                    Cancel
                  </Button>
                  {customerCountryCodeFix && (
                    <Button
                      variant="outlined"
                      onClick={handleUpdateCustomerCountryCode}
                      disabled={isAddingCustomer || isUpdatingCustomerPhone}
                      sx={buttonStyle}
                    >
                      {isUpdatingCustomerPhone
                        ? "Updating..."
                        : customerCountryCodeFix.usesExistingCustomer
                          ? "Use +91 customer"
                          : "Update to +91"}
                    </Button>
                  )}
                  <Button
                    variant="contained"
                    onClick={handleCreateCustomer}
                    disabled={isAddingCustomer || isUpdatingCustomerPhone}
                    sx={buttonStyle}
                  >
                    {isAddingCustomer ? "Adding..." : "Add"}
                  </Button>
                </DialogActions>
              </Dialog>

              {addresses.length > 0 ? (
                !addressConfirmed &&
                  addressCategory === "existing" ? (
                  <Box sx={{ mb: 2 }}>
                    <Typography
                      variant="subtitle2"
                      sx={{ mb: 1 }}
                    >
                      Select address category *
                    </Typography>
                    <Select
                      value={addressCategory}
                      onChange={(e) =>
                        dispatch(
                          setAddressCategory(
                            e.target.value
                          )
                        )
                      }
                      fullWidth
                      size="small"
                    >
                      <MenuItem value="existing">
                        Existing address
                      </MenuItem>
                      <MenuItem value="new">
                        Add new address
                      </MenuItem>
                    </Select>
                  </Box>
                ) : null
              ) : (
                <Typography sx={{ mb: 1 }}>
                  No orders yet. Add an address to continue.
                </Typography>
              )}

              {/* Existing addresses */}
              {/* Existing addresses */}
              {addressCategory === "existing" && addresses.length > 0 && !addressConfirmed && (
                <Box sx={{ mb: 2 }}>
                  {addresses.map((addr, index) => (
                    <Box key={index} sx={{ border: "1px solid #ccc", p: 1, mb: 1 }}>
                      <Box sx={{ display: "flex", alignItems: "center" }}>
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={selectedAddressIndex === index}
                              onChange={() => handleSelectAddress(index)}
                            />
                          }
                          label={`${addr.fullName} (${addr.phone})\n${addr.address1}, ${addr.address2}, ${addr.city}, ${addr.state}, ${addr.country}, ${addr.pincode}`}
                        />
                        {/* Show Edit icon only if this address is selected */}
                        {selectedAddressIndex === index && (
                          <IconButton
                            size="small"
                            onClick={() => handleEditAddress(index)}
                            sx={{ ml: 1 }}
                          >
                            <EditIcon />
                          </IconButton>
                        )}
                      </Box>

                      {/* If editing this address, show an editable form */}
                      {editingAddressIndex === index && (
                        <Box sx={{ mt: 2, border: "1px solid #ddd", p: 1 }}>
                          <TextField
                            label="Full Name"
                            fullWidth
                            size="small"
                            margin="dense"
                            InputProps={{ readOnly: Boolean(repunchSource) }}
                            value={editAddressData.fullName || ""}
                            onChange={(e) => handleChangeEditAddress("fullName", e.target.value)}
                          />
                          <TextField
                            label="Phone"
                            fullWidth
                            size="small"
                            margin="dense"
                            InputProps={{ readOnly: Boolean(repunchSource) }}
                            value={editAddressData.phone || ""}
                            onChange={(e) => handleChangeEditAddress("phone", e.target.value)}
                          />
                          <TextField
                            label="Address 1"
                            fullWidth
                            size="small"
                            margin="dense"
                                    value={editAddressData.address1 || ""}
                            onChange={(e) => handleChangeEditAddress("address1", e.target.value)}
                          />
                          <TextField
                            label="Address 2"
                            fullWidth
                            size="small"
                            margin="dense"
                                    value={editAddressData.address2 || ""}
                            onChange={(e) => handleChangeEditAddress("address2", e.target.value)}
                          />
                          <TextField
                            label="City"
                            fullWidth
                            size="small"
                            margin="dense"
                                    value={editAddressData.city || ""}
                            onChange={(e) => handleChangeEditAddress("city", e.target.value)}
                          />
                          <Select
                            fullWidth
                            size="small"
                            margin="dense"
                                    value={editAddressData.state || ""}
                            onChange={(e) =>
                              handleChangeEditAddress("state", e.target.value)
                            }
                            sx={{ mb: 1 }}
                          >
                            <MenuItem value="">Select State/UT</MenuItem>
                            {INDIAN_STATES.map((st) => (
                              <MenuItem key={st} value={st}>
                                {st}
                              </MenuItem>
                            ))}
                          </Select>
                          <TextField
                            label="Pincode"
                            fullWidth
                            size="small"
                            margin="dense"
                                    value={editAddressData.pincode || ""}
                            onChange={(e) =>
                              handleChangeEditAddress("pincode", e.target.value)
                            }
                          />
                          <TextField
                            label="Country"
                            fullWidth
                            size="small"
                            margin="dense"
                                    value={editAddressData.country || ""}
                            onChange={(e) =>
                              handleChangeEditAddress("country", e.target.value)
                            }
                          />
                          <Button
                            variant="contained"
                            sx={{ mt: 1 }}
                            onClick={() => handleSaveEditedAddress(index)}
                          >
                            Save
                          </Button>
                        </Box>
                      )}
                    </Box>
                  ))}
                </Box>
              )}

              {/* Confirmed existing address */}
              {addressCategory === "existing" &&
                addresses.length > 0 &&
                addressConfirmed &&
                selectedAddressIndex !== null && (
                  <Box sx={{ mb: 2 }}>
                    <Box
                      sx={{
                        border: "1px solid #ccc",
                        p: 1,
                        mb: 1,
                      }}
                    >
                      <Typography variant="body2">
                        {addresses[
                          selectedAddressIndex
                        ].fullName} (
                        {addresses[
                          selectedAddressIndex
                        ].phone}
                        )
                      </Typography>
                      <Typography variant="caption">
                        {addresses[
                          selectedAddressIndex
                        ].address1},{" "}
                        {addresses[
                          selectedAddressIndex
                        ].address2},{" "}
                        {addresses[
                          selectedAddressIndex
                        ].city},{" "}
                        {addresses[
                          selectedAddressIndex
                        ].state},{" "}
                        {addresses[
                          selectedAddressIndex
                        ].country},{" "}
                        {addresses[
                          selectedAddressIndex
                        ].pincode}
                      </Typography>
                    </Box>
                  </Box>
                )}

              {/* New address */}
              {addressCategory === "new" && (
                <Box sx={{ mb: 2 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        disabled={Boolean(repunchSource)}
                        checked={copyNamePhoneChecked}
                        onChange={(e) => setCopyNamePhoneChecked(e.target.checked)}
                      />
                    }
                    label="Use Name & Phone from above"
                  />
                  <TextField
                    label="Full Name"
                    fullWidth
                    size="small"
                    margin="dense"
                    InputProps={{ readOnly: Boolean(repunchSource) }}
                    value={newAddress.fullName || ""}
                    onChange={(e) => handleNewAddressChange("fullName", e.target.value)}
                  />
                  <TextField
                    label="Phone"
                    fullWidth
                    size="small"
                    margin="dense"
                    InputProps={{ readOnly: Boolean(repunchSource) }}
                    value={newAddress.phone || ""}
                    onChange={(e) => handleNewAddressChange("phone", e.target.value)}
                  />
                  <TextField
                    label="Email"
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newAddress.email || ""}
                    onChange={(e) =>
                      handleNewAddressChange(
                        "email",
                        e.target.value
                      )
                    }
                  />
                  <TextField
                    label="Address 1"
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newAddress.address1 || ""}
                    onChange={(e) =>
                      handleNewAddressChange(
                        "address1",
                        e.target.value
                      )
                    }
                  />
                  <TextField
                    label="Address 2"
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newAddress.address2 || ""}
                    onChange={(e) =>
                      handleNewAddressChange(
                        "address2",
                        e.target.value
                      )
                    }
                  />
                  <TextField
                    label="City"
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newAddress.city || ""}
                    onChange={(e) =>
                      handleNewAddressChange(
                        "city",
                        e.target.value
                      )
                    }
                  />
                  <Select
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newAddress.state || ""}
                    onChange={(e) =>
                      handleNewAddressChange(
                        "state",
                        e.target.value
                      )
                    }
                    sx={{ mb: 1 }}
                  >
                    <MenuItem value="">
                      Select State/UT
                    </MenuItem>
                    {INDIAN_STATES.map((st) => (
                      <MenuItem key={st} value={st}>
                        {st}
                      </MenuItem>
                    ))}
                  </Select>
                  <TextField
                    label="Pincode"
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newAddress.pincode || ""}
                    onChange={(e) =>
                      handleNewAddressChange(
                        "pincode",
                        e.target.value
                      )
                    }
                  />
                  <TextField
                    label="Country"
                    fullWidth
                    size="small"
                    margin="dense"
                    value={newAddress.country || ""}
                    onChange={(e) =>
                      handleNewAddressChange(
                        "country",
                        e.target.value
                      )
                    }
                  />
                </Box>
              )}

              {/* Copy & Confirm in one line */}
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "nowrap",
                  gap: 2,
                  mb: 2,
                  overflowX: "auto",
                }}
              >
                <Button
                  variant="outlined"
                  onClick={handleCopyAddress}
                  sx={buttonStyle}
                >
                  Copy Address
                </Button>
                <Button
                  variant="contained"
                  onClick={handleConfirmAddress}
                  disabled={
                    addressConfirmed ||
                    !isAddressSelectedOrFilled()
                  }
                  sx={buttonStyle}
                >
                  {addressConfirmed
                    ? "Confirmed"
                    : "Confirm Address"}
                </Button>
              </Box>
              {copyStatus ? (
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
                  {copyStatus}
                </Typography>
              ) : null}

              {/* Payment Method */}
              {addressConfirmed && (
                <Box
                  sx={{
                    border: "1px solid #ccc",
                    p: 2,
                    borderRadius: 2,
                    mb: 2,
                  }}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={isFutureOrder}
                        disabled={Boolean(repunchSource)}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setIsFutureOrder(checked);
                          if (!checked) {
                            setFutureOrderDate("");
                          }
                        }}
                      />
                    }
                    label="Future date order"
                    sx={{ mb: 1 }}
                  />
                  {isFutureOrder && (
                    <TextField
                      label="Future delivery date"
                      type="date"
                      fullWidth
                      value={futureOrderDate}
                      onChange={(event) => setFutureOrderDate(event.target.value)}
                      inputProps={{
                        min: dateInputValueDaysFromToday(1),
                        max: dateInputValueDaysFromToday(15),
                      }}
                      InputLabelProps={{ shrink: true }}
                      sx={{ mb: 2 }}
                      size="small"
                    />
                  )}
                  {lastPaymentMethod && (
                    <Box sx={{ mb: 1.5, px: 1.5, py: 1, borderRadius: 1.5, backgroundColor: "#E8F5EE", border: "1px solid #9DD7B5" }}>
                      <Typography variant="body2" sx={{ color: "#137A4B", fontWeight: 800 }}>
                        {customerName || "This customer"} did {lastPaymentMethod.toLowerCase()} last time
                      </Typography>
                    </Box>
                  )}
                  <Typography
                    variant="subtitle1"
                    sx={{ mb: 1 }}
                  >
                    Select Payment Method
                  </Typography>
                  <Select
                    displayEmpty
                    value={paymentMethod || ""}
                    onChange={(e) => {
                      if (repunchSource) repunchUserEdits.current.payment = true;
                      dispatch(setPaymentMethod(e.target.value));
                    }}
                    fullWidth
                    sx={{ mb: 2 }}
                    size="small"
                    renderValue={(selected) =>
                      selected === "" ? <em>Select Payment Method</em> : selected
                    }
                  >
                    <MenuItem value="Prepaid">Prepaid</MenuItem>
                    <MenuItem value="COD">COD</MenuItem>
                    <MenuItem value="Partial Paid">Partial Paid</MenuItem>
                  </Select>

                  {(paymentMethod === "Prepaid" || paymentMethod === "Partial Paid") && (
                    <>
                      {paymentMethod === "Partial Paid" && (
                        <TextField
                          label="Partial Paid Amount (any amount below total) (₹)"
                          type="number"
                          fullWidth
                          value={partialPaidAmount}
                          onChange={(e) => {
                            setPartialPaidAmount(e.target.value);
                            if (razorpayLink) dispatch(setRazorpayLink(""));
                          }}
                          sx={{ mb: 2 }}
                          size="small"
                          helperText={`Remaining COD: ₹${Math.max(
                            0,
                            Math.max(0, Number(finalTotal || 0)) - Number(partialPaidAmount || 0)
                          ).toFixed(2)}`}
                        />
                      )}

                      <Button
                        variant="contained"
                        onClick={handleGeneratePaymentLink}
                        sx={{ ...buttonStyle, mb: 2 }}
                        disabled={Boolean(razorpayLink)}
                      >
                        {razorpayLink
                          ? "Link Generated"
                          : "Generate Payment Link"}
                      </Button>
                      {razorpayLink && (
                        <Box sx={{ mb: 2 }}>
                          <Typography
                            variant="body2"
                            sx={{ mb: 1 }}
                          >
                            Payment Link:
                          </Typography>
                          <Button
                            variant="outlined"
                            onClick={async () => {
                              const copied = await copyToClipboardSafely(razorpayLink);
                              setCopyStatus(
                                copied
                                  ? "Payment link copied."
                                  : "Copy blocked by browser permissions."
                              );
                            }}
                            sx={buttonStyle}
                          >
                            Copy Link
                          </Button>
                        </Box>
                      )}
                      <TextField
                        label="Enter Transaction ID"
                        variant="outlined"
                        fullWidth
                        value={transactionId}
                        error={Boolean(transactionIdError)}
                        helperText={transactionIdError || " "}
                        onChange={(e) => {
                          if (transactionIdError) setTransactionIdError("");
                          dispatch(
                            setTransactionId(
                              e.target.value
                            )
                          );
                        }}
                        sx={{ mb: 2 }}
                        size="small"
                      />
                    </>
                  )}
                  {repunchError && <Alert severity="error" sx={{ mb: 2 }}>{repunchError}</Alert>}
                  {repunchDiscountCoversTotal && <Alert severity="warning" sx={{ mb: 2 }}>The discount is equal to or greater than the cart total. Reduce the discount or add products before placing this repunch.</Alert>}
                  {paymentMethod && (
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
                      <Button
                        variant="contained"
                        color="success"
                        onClick={handleCreateOrder}
                        disabled={
                          isOrderLoading ||
                          (Boolean(repunchSource) && (repunchLocked || !cart.length || Number(finalTotal) <= 0)) ||
                          (Boolean(repunchSource) && repunchIdentityLoading) ||
                          !confirmedAddress ||
                          (isFutureOrder && !futureOrderDate) ||
                          (paymentMethod === "Prepaid" && transactionId.trim() === "") ||
                          (paymentMethod === "Partial Paid" &&
                            (Number(partialPaidAmount || 0) <= 0 ||
                              Number(partialPaidAmount || 0) >= Math.max(0, Number(finalTotal || 0)) ||
                              transactionId.trim() === ""))
                        }
                        sx={buttonStyle}
                      >
                        {isOrderLoading ? <CircularProgress size={20} sx={{ color: "lightgreen" }} /> : repunchSource ? "Repunch Order" : "Create Order"}
                      </Button>
                      <Button
                        variant="outlined"
                        startIcon={<LinkIcon />}
                        onClick={handleCreateOrderLink}
                        disabled={Boolean(repunchSource) || creatingOrderLink || !confirmedAddress || !cart.length || !paymentMethod || isFutureOrder}
                        sx={buttonStyle}
                      >
                        {creatingOrderLink ? "Creating link..." : orderLinkUrl ? "Regenerate 7-day link" : "Create 7-day link"}
                      </Button>
                    </Box>
                  )}

                  {isFutureOrder && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                      7-day links support immediate orders only. Use Create Order to schedule this future-date order.
                    </Typography>
                  )}

                  {orderLinkUrl && (
                    <Box sx={{ mt: 1.5, display: "grid", gap: 1 }}>
                      <TextField size="small" label="7-day order link" value={orderLinkUrl} InputProps={{ readOnly: true }} fullWidth />
                      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                        <Button size="small" startIcon={<ContentCopyIcon />} onClick={() => copyToClipboardSafely(orderLinkUrl)}>Copy link</Button>
                        <Button size="small" color="success" startIcon={<SendIcon />} onClick={sendOrderLinkOnWhatsApp}>Send on WhatsApp</Button>
                      </Box>
                    </Box>
                  )}

                </Box>
              )}
            </Box>
          </motion.div>
        )}

        <Button
          variant="text"
          fullWidth
          onClick={closeDrawer}
          sx={{ mt: 2 }}
        >
          Close
        </Button>

        {/* ORDER SUCCESS POPUP & CONFETTI */}
        {showOrderSuccess && (
          <Box
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-success-title"
            onClick={handleCloseOrderPopup}
            sx={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(0, 0, 0, 0.5)",
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              p: 2,
            }}
          >
            <Box
              onClick={(event) => event.stopPropagation()}
              sx={{
                position: "relative",
                backgroundColor: "#fff",
                borderRadius: 2,
                p: 4,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: "min(100%, 440px)",
                maxHeight: "calc(100vh - 32px)",
                overflowY: "auto",
              }}
            >
              <IconButton
                aria-label="Close order success dialog"
                onClick={handleCloseOrderPopup}
                sx={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  color: "text.secondary",
                }}
              >
                <CloseIcon />
              </IconButton>
              <img
                src="https://cdn.shopify.com/s/files/1/0734/7155/7942/files/website_right_tick_animation.gif?v=1741346413"
                alt="Success Animation"
                style={{ width: "80px", height: "80px" }}
              />

              <Typography
                id="order-success-title"
                variant="h5"
                sx={{ mt: 2, textAlign: "center" }}
              >
                {futureOrderId ? "Your future order has been saved!" : "Your order has been successfully created! 🎉"}
              </Typography>
              {orderId && (
                <Typography sx={{ mt: 1 }}>
                  Order id is: {orderId}
                </Typography>
              )}
              {futureOrderId && (
                <Typography sx={{ mt: 1 }}>
                  Future order id is: {futureOrderId}
                </Typography>
              )}
              {/* Notes field and button */}
              <TextField
                label="Add Order Notes"
                variant="outlined"
                fullWidth
                value={orderNotes}
                onChange={(e) =>
                  setOrderNotes(e.target.value)
                }
                sx={{ mt: 2, mb: 1 }}
              />
              <Button
                variant="contained"
                onClick={handleAddNotesClick}
                sx={buttonStyle}
              >
                Add Notes
              </Button>
            </Box>
            <ReactConfetti
              width={confettiSize.width}
              height={confettiSize.height}
              recycle={false}
              style={{ pointerEvents: "none" }}
            />
          </Box>
        )}
        {showOrderDetailsPopup && (orderId || futureOrderId) && (
          <OrderDetailsPopup
            orderId={orderId}
            futureOrderId={futureOrderId}
            futureOrderData={futureOrderData}
            agentName={loggedInAgentName}
            discount={Number(appliedDiscount || 0)}
            discountType={discountType}
            discountPercent={
              discountType === "percentage" ? Number(discountValue) || 0 : 0
            }
            paymentMethod={paymentMethod}
            transactionId={transactionId}
            onClose={handleCloseOrderDetailsPopup}
          />
        )}
      </Box>
    </ThemeProvider>
  );
};

export default CartDrawer;
  const copyToClipboardSafely = async (text) => {
    const value = String(text || "");
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (error) {
      // Fall through to legacy copy fallback.
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.setAttribute("readonly", "readonly");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);
      return Boolean(copied);
    } catch (error) {
      return false;
    }
  };
