import { Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { User } from '../models/user.model';
import { Observable, from, map, switchMap, tap } from 'rxjs';
import { initializeApp, getApps, getApp, FirebaseOptions } from 'firebase/app';
import {
  Auth,
  ConfirmationResult,
  GoogleAuthProvider,
  RecaptchaVerifier,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  User as FirebaseUser
} from 'firebase/auth';
import { environment } from '../../../environments/environment';

const STORAGE_KEY = 'foodpoint_user';
const TOKEN_KEY = 'foodpoint_token';
const EMAIL_LINK_KEY = 'foodpoint_email_link';

@Injectable({ providedIn: 'root' })
export class AuthService {
  currentUser = signal<User | null>(null);
  token = signal<string | null>(localStorage.getItem(TOKEN_KEY));

  private firebaseApp = getApps().length ? getApp() : initializeApp(environment.firebaseConfig as FirebaseOptions);
  private authInstance: Auth = getAuth(this.firebaseApp);
  private googleProvider = new GoogleAuthProvider();
  private phoneConfirmation: ConfirmationResult | null = null;
  private recaptchaVerifier: RecaptchaVerifier | null = null;
  private actionCodeSettings = {
    url: `${window.location.origin}/finishSignIn`,
    handleCodeInApp: true
  };

  constructor(private router: Router) {
    this.restoreUser();
    void this.initializeAuth();
    this.listenToAuthState();
  }

  get currentUserValue(): User | null {
    this.restoreUser();
    return this.currentUser();
  }

  get authToken(): string | null {
    return this.token();
  }

  isLoggedIn(): boolean {
    this.restoreUser();
    return !!this.currentUser();
  }

  restoreUser(): void {
    const savedUser = localStorage.getItem(STORAGE_KEY);
    if (savedUser && !this.currentUser()) {
      try {
        this.currentUser.set(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }

  requestOtp(identifier: string): Observable<{ message: string; identifier: string; channel: string }> {
    return from(this.sendPhoneOtp(identifier)).pipe(
      map(() => ({ message: 'OTP sent successfully.', identifier, channel: 'sms' }))
    );
  }

  verifyOtp(identifier: string, otp: string): Observable<{ token: string; user: User }> {
    return from(this.confirmPhoneOtp(otp)).pipe(
      switchMap((user) => from(user.getIdToken()).pipe(map((token) => ({ token, user: this.mapUser(user) }))))
    ).pipe(tap(({ token, user }) => this.persistSession(user, token)));
  }

  login(email: string, password: string): Observable<{ token: string; user: User }> {
    return from(signInWithEmailAndPassword(this.authInstance, email, password)).pipe(
      switchMap(({ user }) => from(user.getIdToken()).pipe(map((token) => ({ token, user: this.mapUser(user) }))))
    ).pipe(tap(({ token, user }) => this.persistSession(user, token)));
  }

  register(name: string, email: string, password: string): Observable<{ token: string; user: User }> {
    return from(createUserWithEmailAndPassword(this.authInstance, email, password)).pipe(
      switchMap(async ({ user }) => {
        await updateProfile(user, { displayName: name });
        return user;
      }),
      switchMap((user) => from(user.getIdToken()).pipe(map((token) => ({ token, user: this.mapUser(user) }))))
    ).pipe(tap(({ token, user }) => this.persistSession(user, token)));
  }

  signInWithGoogle(): Observable<{ token: string; user: User }> {
    return from(signInWithPopup(this.authInstance, this.googleProvider)).pipe(
      switchMap(({ user }) => from(user.getIdToken()).pipe(map((token) => ({ token, user: this.mapUser(user) }))))
    ).pipe(tap(({ token, user }) => this.persistSession(user, token)));
  }

  loginWithEmailPassword(email: string, password: string): Observable<{ token: string; user: User }> {
    return this.login(email, password);
  }

  requestPhoneOtp(phoneNumber: string): Observable<{ message: string; identifier: string; channel: string }> {
    return this.requestOtp(phoneNumber);
  }

  verifyPhoneOtp(otp: string): Observable<{ token: string; user: User }> {
    return this.verifyOtp('', otp);
  }

  sendEmailLink(email: string): Observable<{ message: string }> {
    return from(this.sendMagicLink(email)).pipe(map(() => ({ message: 'Magic link sent. Check your inbox.' })));
  }

  finishEmailSignIn(email: string): Observable<{ token: string; user: User }> {
    return from(this.completeMagicLink(email)).pipe(
      switchMap((user) => from(user.getIdToken()).pipe(map((token) => ({ token, user: this.mapUser(user) }))))
    ).pipe(tap(({ token, user }) => this.persistSession(user, token)));
  }

  logout(): void {
    signOut(this.authInstance).finally(() => {
      this.clearSession();
      this.router.navigate(['/login']);
    });
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return from(sendPasswordResetEmail(this.authInstance, email)).pipe(map(() => ({ message: 'Password reset email sent.' })));
  }

  private async initializeAuth(): Promise<void> {
    await setPersistence(this.authInstance, browserLocalPersistence);
  }

  private listenToAuthState(): void {
    onAuthStateChanged(this.authInstance, async (user) => {
      if (!user) {
        this.clearSession();
        return;
      }

      const token = await user.getIdToken();
      this.persistSession(this.mapUser(user), token);
    });
  }

  private async sendPhoneOtp(phoneNumber: string): Promise<FirebaseUser> {
    const normalized = phoneNumber.trim();
    if (!/^\+[1-9]\d{1,14}$/.test(normalized)) {
      throw new Error('Invalid phone number. Use E.164 format, for example +919999999999.');
    }

    const verifier = await this.ensureRecaptcha();
    const confirmation = await signInWithPhoneNumber(this.authInstance, normalized, verifier);
    this.phoneConfirmation = confirmation;
    return this.authInstance.currentUser as FirebaseUser;
  }

  private async confirmPhoneOtp(otp: string): Promise<FirebaseUser> {
    if (!this.phoneConfirmation) {
      throw new Error('Phone verification has not been started.');
    }

    const result = await this.phoneConfirmation.confirm(otp);
    return result.user;
  }

  private async ensureRecaptcha(): Promise<RecaptchaVerifier> {
    if (!this.recaptchaVerifier) {
      this.recaptchaVerifier = new RecaptchaVerifier(this.authInstance, 'phone-recaptcha-container', {
        size: 'invisible',
        callback: () => undefined
      });
      await this.recaptchaVerifier.render();
    }

    return this.recaptchaVerifier;
  }

  private async sendMagicLink(email: string): Promise<void> {
    await sendSignInLinkToEmail(this.authInstance, email.trim(), this.actionCodeSettings);
    localStorage.setItem(EMAIL_LINK_KEY, email.trim());
  }

  private async completeMagicLink(email: string): Promise<FirebaseUser> {
    if (!isSignInWithEmailLink(this.authInstance, window.location.href)) {
      throw new Error('This sign-in link is not valid for this device.');
    }

    const result = await signInWithEmailLink(this.authInstance, email, window.location.href);
    localStorage.removeItem(EMAIL_LINK_KEY);
    return result.user;
  }

  private persistSession(user: User, token: string): void {
    this.token.set(token);
    this.currentUser.set(user);
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  }

  private clearSession(): void {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TOKEN_KEY);
    this.currentUser.set(null);
    this.token.set(null);
    this.phoneConfirmation = null;
  }

  private mapUser(user: FirebaseUser | null): User {
    return {
      id: user?.uid ?? 'guest',
      name: user?.displayName || user?.email?.split('@')[0] || 'FoodPoint User',
      email: user?.email || '',
      role: this.inferRole(user)
    };
  }

  private inferRole(user: FirebaseUser | null): 'student' | 'owner' {
    const email = user?.email ?? '';
    if (email.toLowerCase().includes('owner') || email.toLowerCase().includes('admin')) {
      return 'owner';
    }
    return 'student';
  }
}
