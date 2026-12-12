export interface User {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  photoURL?: string;
  emailVerified?: boolean;
  password?: string;
  role: 'student' | 'owner';
}
