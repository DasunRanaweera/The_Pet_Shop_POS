const payhereMode = process.env.PAYHERE_MODE === 'live' ? 'live' : 'sandbox';

const paymentConfig = {
  payhere: {
    mode: payhereMode,
    merchantId: process.env.PAYHERE_MERCHANT_ID || '',
    merchantSecret: process.env.PAYHERE_MERCHANT_SECRET || '',
    returnUrl: process.env.PAYHERE_RETURN_URL || 'http://localhost:5173/payments/success',
    cancelUrl: process.env.PAYHERE_CANCEL_URL || 'http://localhost:5173/payments/cancel',
    notifyUrl: process.env.PAYHERE_NOTIFY_URL || 'http://localhost:5000/api/v1/payments/payhere/notify',
    checkoutUrl:
      payhereMode === 'live'
        ? 'https://www.payhere.lk/pay/checkout'
        : 'https://sandbox.payhere.lk/pay/checkout',
  },
};

function isPayHereConfigured() {
  const { merchantId, merchantSecret } = paymentConfig.payhere;
  return Boolean(
    merchantId &&
      merchantSecret &&
      !merchantId.startsWith('your_') &&
      !merchantSecret.startsWith('your_')
  );
}

module.exports = { paymentConfig, isPayHereConfigured };
