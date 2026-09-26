import axios from 'axios';

// ⚠️ REPLACE THIS WITH YOUR SANDBOX TOKEN
const PAWAPAY_TOKEN = 'eyJraWQiOiIxIiwiYWxnIjoiRVMyNTYifQ.eyJ0dCI6IkFBVCIsInN1YiI6IjEzMDMwIiwibWF2IjoiMSIsImV4cCI6MjA4MTc3MTI5OSwiaWF0IjoxNzY2MjM4NDk5LCJwbSI6IkRBRixQQUYiLCJqdGkiOiJmMjMzYzE1OC0zZTNkLTRkNDktYmYzNi1kMTAzMzI0ZGNjYmIifQ.1NsOi_ySmuhEMw36IKdgBoAmM-xbiP8mv89nVKI8_2pWujtDoUfy3sZBXixD-B9vhqjG9L2r77HK2mvhf_d9ww'; 
const BASE_URL = 'https://api.sandbox.pawapay.cloud';

// Helper to generate a valid UUID
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

export const initiatePayment = async (phone, amount, orderId) => {
  try {
    // 1. Format Phone
    let formattedPhone = phone.replace('+', '').replace(/\s/g, '');
    if (formattedPhone.startsWith('6')) formattedPhone = '237' + formattedPhone;

    // 2. Network Detection
    let correspondent = 'MTN_MOMO_CMR'; 
    const orangePattern = /^(237)?(69|65[5-9])/;
    if (orangePattern.test(formattedPhone)) {
      correspondent = 'ORANGE_MONEY_CMR';
    }

    const transactionId = generateUUID(); 

    console.log(`🚀 Paying ${amount} XAF via ${correspondent} to ${formattedPhone}`);

    const payload = {
      depositId: transactionId,
      amount: amount.toString(),
      currency: "XAF",
      country: "CMR",
      correspondent: correspondent,
      payer: {
        type: "MSISDN",
        address: {
          value: formattedPhone
        }
      },
      customerTimestamp: new Date().toISOString(), // ✅ ADDED THIS REQUIRED FIELD
      statementDescription: `Order ${orderId}`
    };

    const response = await axios.post(`${BASE_URL}/deposits`, payload, {
      headers: {
        'Authorization': `Bearer ${PAWAPAY_TOKEN}`,
        'Content-Type': 'application/json',
      }
    });

    console.log("✅ Payment Initiated:", response.data);
    return response.data;

  } catch (error) {
    console.error("❌ Payment Error:", JSON.stringify(error.response?.data || error.message, null, 2));
    throw error;
  }
};