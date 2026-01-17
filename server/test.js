console.log('Testing imports...');
try {
  const mongoose = require('mongoose');
  console.log('✅ Mongoose imported successfully');
  
  const Session = require('./models/Session');
  console.log('✅ Session model imported successfully');
  
  console.log('All imports working!');
} catch (error) {
  console.error('❌ Import error:', error.message);
}