export const environment = {
  production: true,
  // Production: hosting must forward /api to the backend, OR replace with the full https backend URL, e.g. 'https://api.mydomain.com/api'
  apiUrl: '/api',
  enableApple: false,
  enableMicrosoft: false,
  appUrl: '',
  canteenHours: { opensAt: '09:00', closesAt: '17:00' },
  firebaseConfig: {
    apiKey: 'AIzaSyBgDT8QufGlNzFOuWeCT-PZ6anItFOmhk0',
    authDomain: 'foodpoint-67251.firebaseapp.com',
    projectId: 'foodpoint-67251',
    storageBucket: 'foodpoint-67251.firebasestorage.app',
    messagingSenderId: '728988274954',
    appId: '1:728988274954:web:fe9d3c1f02129481736af3'
  }
};
