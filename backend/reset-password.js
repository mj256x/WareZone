require('dotenv').config();

const mongoose = require('mongoose');
const User = require('./models/User');
const { hashPassword } = require('./utils/passwords');

async function resetPassword() {
  await mongoose.connect(
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/manufacturing-erp-arabic-final-fixes'
  );

  const email = 'mahmoodh.vip123@gmail.com';
  const newPassword = 'mahmoodh123';

  const user = await User.findOne({ email });

  if (!user) {
    console.log('User not found');
    return;
  }

  user.password = hashPassword(newPassword);
  await user.save();

  console.log('Password updated successfully');
  await mongoose.disconnect();
}

resetPassword().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});