import { isCustomerDeliveredStatus } from './shipmentDelivery';

test.each(['Delivered', 'DELIVERED', ' delivered ', 'delivered_paid_cod', 'Delivered & Paid COD'])(
  '%s is a customer delivery', status => expect(isCustomerDeliveredStatus(status)).toBe(true)
);

test.each(['Delivered to', 'DELIVERED BACK TO SHIPPER', 'Delivered to seller', 'Returned to origin',
  'RTO Delivered', 'Undelivered', 'Not Delivered', 'Shipment Partially Delivered', 'Out for Delivery', '', null])(
  '%s must not count or display as a successful customer delivery',
  status => expect(isCustomerDeliveredStatus(status)).toBe(false)
);
