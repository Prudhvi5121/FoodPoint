import { Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { User } from '../models/user.model';
import { Observable, catchError, firstValueFrom, from, map, switchMap, throwError } from 'rxjs';
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import type {
  Auth,
  AuthCredential,
  ConfirmationResult,
  RecaptchaVerifier,
  User as FirebaseUser
} from 'firebase/auth';
import { environment } from '../../../environments/environment';
import { CartService } from './cart.service';

const STORAGE_KEY = 'foodpoint_user';
const TOKEN_KEY = 'foodpoint_token';
const EMAIL_LINK_KEY = 'foodpoint_email_link';

interface UserProfileDocument {
  role?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  photoURL?: string;
}

export function friendlyAuthError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';

  const messages: Record<string, string> = {
    'auth/invalid-credential': 'That email or password does not match. Please try again.',
    'auth/wrong-password': 'That email or password does not match. Please try again.',
    'auth/user-not-found': 'That email or password does not match. Please try again.',
    'auth/too-many-requests': 'Too many attempts. Please wait a little and try again.',
    'auth/quota-exceeded': 'SMS delivery is temporarily limited. Try again later or contact the canteen team.',
    'auth/missing-client-identifier': 'Phone verification could not start. Refresh and try again.',
    'auth/app-not-authorized': 'Phone sign-in is not enabled for this app domain.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled. Contact the FoodPoint administrator.',
    'auth/invalid-verification-code': 'That code is not valid. Check it and try again.',
    'auth/code-expired': 'That code has expired. Request a new one.',
    'auth/session-expired': 'That sign-in session expired. Start again to receive a new code.',
    'auth/captcha-check-failed': 'Phone verification could not be completed. Try again.',
    'auth/network-request-failed': 'You appear to be offline. Check your connection and try again.',
    'auth/popup-closed-by-user': 'The sign-in window was closed before you finished.',
    'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow popups or try again.',
    'auth/cancelled-popup-request': 'Another sign-in window is already open. Finish it or try again.',
    'auth/account-exists-with-different-credential':
      'An account already uses this email with another sign-in method. Sign in with that method to link your accounts.',
    'auth/email-already-in-use': 'An account already exists for that email. Try signing in instead.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/weak-password': 'Choose a stronger password with at least 6 characters.',
    'auth/user-disabled': 'This account has been disabled. Contact the FoodPoint administrator.',
    'auth/invalid-phone-number': 'Enter a valid phone number.',
    'auth/missing-phone-number': 'Enter your phone number.',
    'auth/recaptcha-check-failed': 'Phone verification could not be completed. Please try again.',
    'auth/invalid-action-code': 'This email link is invalid or has already been used.',
    'auth/expired-action-code': 'This email link has expired. Request a new one.',
    'auth/unauthorized-continue-uri': 'The sign-in link domain is not authorized in Firebase.',
    'auth/invalid-continue-uri': 'The sign-in link address is not configured correctly.',
    'auth/credential-already-in-use': 'This sign-in method is already linked to another account.',
    'auth/provider-already-linked': 'This sign-in method is already connected to your account.',
    'permission-denied': 'Your profile could not be accessed. Check the Firebase Firestore rules.'
  };

  if (messages[code]) return messages[code];
  if (!code && error instanceof Error) return error.message;
  return 'We could not complete sign-in. Please try again.';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly currentUser = signal<User | null>(null);
  readonly token = signal<string | null>(this.readStorage(TOKEN_KEY));
  readonly authError = signal('');
  readonly pendingLinkEmail = signal<string | null>(null);
  readonly logoutConfirmOpen = signal(false);
  readonly toastMessage = signal('');
  readonly ready: Promise<void>;

  private firebaseApp: FirebaseApp | null = null;
  private firebaseAppPromise: Promise<FirebaseApp> | null = null;
  private authInstance: Auth | null = null;
  private authPromise: Promise<Auth> | null = null;
  private readonly actionCodeSettings = {
    url: `${(environment.appUrl || window.location.origin).replace(/\/$/, '')}/finishSignIn`,
    handleCodeInApp: true
  };
  private phoneConfirmation: ConfirmationResult | null = null;
  private recaptchaVerifier: RecaptchaVerifier | null = null;
  private pendingCredential: AuthCredential | null = null;

  constructor(private router: Router, private cart: CartService) {
    this.ready = this.initializeAuth();
  }

  get currentUserValue(): User | null {
    return this.currentUser();
  }

  get authToken(): string | null {
    return this.token();
  }

  isLoggedIn(): boolean {
    return !!this.currentUser();
  }

  async ensureUserProfile(firebaseUser?: FirebaseUser): Promise<User> {
    const currentUser = firebaseUser || (await this.getAuthInstance()).currentUser;
    if (!currentUser) throw new Error('A signed-in Firebase user is required.');
    return this.ensureProfile(currentUser);
  }

  signInWithEmail(email: string, password: string): Observable<{ token: string; user: User }> {
    return from(this.getAuthInstance().then(async (auth) => {
      const { signInWithEmailAndPassword } = await import('firebase/auth');
      return signInWithEmailAndPassword(auth, email.trim(), password);
    })).pipe(
      switchMap(({ user }) => from(this.completeSignIn(user)))
    );
  }

  login(email: string, password: string): Observable<{ token: string; user: User }> {
    return this.signInWithEmail(email, password);
  }

  loginWithEmailPassword(email: string, password: string): Observable<{ token: string; user: User }> {
    return this.signInWithEmail(email, password);
  }

  register(name: string, email: string, password: string): Observable<{ token: string; user: User }> {
    return from((async () => {
      const auth = await this.getAuthInstance();
      const { createUserWithEmailAndPassword, sendEmailVerification, updateProfile } = await import('firebase/auth');
      const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(user, { displayName: name.trim() });
      await sendEmailVerification(user, this.actionCodeSettings);
      return user;
    })()).pipe(
      switchMap((user) => from(this.completeSignIn(user)))
    );
  }

  signInWithGoogle(): Observable<{ token: string; user: User }> {
    return from(this.signInWithOAuth('google'));
  }

  signInWithApple(): Observable<{ token: string; user: User }> {
    return from(this.signInWithOAuth('apple.com'));
  }

  signInWithMicrosoft(): Observable<{ token: string; user: User }> {
    return from(this.signInWithOAuth('microsoft.com'));
  }

  sendOtp(phoneNumber: string): Observable<{ message: string; identifier: string; channel: string }> {
    return from(this.sendPhoneOtp(phoneNumber)).pipe(
      map(() => ({ message: 'Verification code sent.', identifier: phoneNumber, channel: 'sms' }))
    );
  }

  requestOtp(identifier: string): Observable<{ message: string; identifier: string; channel: string }> {
    return this.sendOtp(identifier);
  }

  requestPhoneOtp(phoneNumber: string): Observable<{ message: string; identifier: string; channel: string }> {
    return this.sendOtp(phoneNumber);
  }

  verifyOtp(otp: string, legacyOtp?: string): Observable<{ token: string; user: User }> {
    const code = legacyOtp ?? otp;
    return from(this.confirmPhoneOtp(code)).pipe(
      catchError((error: unknown) => {
        return from(this.rememberPendingCredential(error, 'phone')).pipe(
          switchMap(() => throwError(() => error))
        );
      }),
      switchMap((user) => from(this.completeSignIn(user)))
    );
  }

  verifyPhoneOtp(otp: string): Observable<{ token: string; user: User }> {
    return this.verifyOtp(otp);
  }

  sendEmailLink(email: string): Observable<{ message: string }> {
    return from(this.sendMagicLink(email)).pipe(
      map(() => ({ message: 'Magic link sent. Check your inbox.' }))
    );
  }

  finishEmailSignIn(email: string): Observable<{ token: string; user: User }> {
    return from(this.completeMagicLink(email)).pipe(
      switchMap((user) => from(this.completeSignIn(user)))
    );
  }

  isEmailLinkSignIn(): boolean {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'signIn' && Boolean(params.get('oobCode'));
  }

  savedSignInEmail(): string | null {
    return this.readStorage(EMAIL_LINK_KEY);
  }

  resendVerificationEmail(): Observable<void> {
    return from((async () => {
      const user = (await this.getAuthInstance()).currentUser;
      if (!user) throw new Error('Sign in before requesting another verification email.');
      const { sendEmailVerification } = await import('firebase/auth');
      await sendEmailVerification(user, this.actionCodeSettings);
    })());
  }

  async refreshEmailVerificationStatus(): Promise<boolean> {
    const firebaseUser = (await this.getAuthInstance()).currentUser;
    if (!firebaseUser) return false;
    const { reload } = await import('firebase/auth');
    await reload(firebaseUser);
    await this.persistFirebaseUser(firebaseUser);
    return firebaseUser.emailVerified;
  }

  requestLogout(): void {
    this.logoutConfirmOpen.set(true);
  }

  cancelLogout(): void {
    this.logoutConfirmOpen.set(false);
  }

  clearToast(): void {
    this.toastMessage.set('');
  }

  async confirmSignOut(): Promise<void> {
    this.logoutConfirmOpen.set(false);
    try {
      await this.signOut();
      await this.router.navigate(['/login']);
    } catch (error: unknown) {
      this.authError.set(friendlyAuthError(error));
    }
  }

  async signOut(): Promise<void> {
    const auth = await this.getAuthInstance();
    const { signOut } = await import('firebase/auth');
    let remoteCartCouldNotBeCleared = false;
    try {
      await firstValueFrom(this.cart.clear());
    } catch {
      remoteCartCouldNotBeCleared = true;
      this.cart.reset();
    }
    await signOut(auth);
    this.clearSession();
    this.cart.reset();
    this.toastMessage.set(remoteCartCouldNotBeCleared
      ? "You've been logged out. Your server cart could not be cleared."
      : "You've been logged out");
    setTimeout(() => this.toastMessage.set(''), 5000);
  }

  logout(): void {
    this.requestLogout();
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return from(this.getAuthInstance().then(async (auth) => {
      const { sendPasswordResetEmail } = await import('firebase/auth');
      return sendPasswordResetEmail(auth, email.trim());
    })).pipe(
      map(() => ({ message: 'Password reset email sent.' }))
    );
  }

  private async initializeAuth(): Promise<void> {
    if (!this.hasFirebaseConfig()) {
      this.authError.set('Firebase Authentication is not configured for this deployment.');
      return;
    }

    let auth: Auth;
    let sdk: typeof import('firebase/auth');
    try {
      auth = await this.getAuthInstance();
      sdk = await import('firebase/auth');
      await sdk.setPersistence(auth, sdk.browserLocalPersistence);
      const redirectResult = await sdk.getRedirectResult(auth);
      if (redirectResult) {
        await this.completeSignIn(redirectResult.user);
      }
    } catch (error: unknown) {
      this.authError.set(friendlyAuthError(error));
      if (!this.authInstance) return;
      auth = this.authInstance;
      sdk = await import('firebase/auth');
    }

    await new Promise<void>((resolve) => {
      let firstStateResolved = false;
      sdk.onAuthStateChanged(
        auth,
        async (firebaseUser) => {
          try {
            if (firebaseUser) {
              await this.persistFirebaseUser(firebaseUser);
            } else {
              this.clearSession();
            }
          } catch (error: unknown) {
            this.authError.set(friendlyAuthError(error));
            this.clearSession();
          } finally {
            if (!firstStateResolved) {
              firstStateResolved = true;
              resolve();
            }
          }
        },
        (error) => {
          this.authError.set(friendlyAuthError(error));
          if (!firstStateResolved) {
            firstStateResolved = true;
            resolve();
          }
        }
      );
    });
  }

  private async signInWithOAuth(providerId: 'google' | 'apple.com' | 'microsoft.com'): Promise<{ token: string; user: User }> {
    const auth = await this.getAuthInstance();
    const sdk = await import('firebase/auth');
    const provider = providerId === 'google'
      ? new sdk.GoogleAuthProvider()
      : new sdk.OAuthProvider(providerId);
    if (this.isMobileBrowser()) {
      await sdk.signInWithRedirect(auth, provider);
      return new Promise<{ token: string; user: User }>(() => undefined);
    }

    try {
      const result = await sdk.signInWithPopup(auth, provider);
      return this.completeSignIn(result.user);
    } catch (error: unknown) {
      await this.rememberPendingCredential(error, provider.providerId);
      if (this.errorCode(error) === 'auth/popup-blocked') {
        await sdk.signInWithRedirect(auth, provider);
        return new Promise<{ token: string; user: User }>(() => undefined);
      }
      throw error;
    }
  }

  private async completeSignIn(firebaseUser: FirebaseUser): Promise<{ token: string; user: User }> {
    let signedInUser = firebaseUser;
    if (this.pendingCredential) {
      const { linkWithCredential } = await import('firebase/auth');
      const linked = await linkWithCredential(firebaseUser, this.pendingCredential);
      signedInUser = linked.user;
      this.pendingCredential = null;
      this.pendingLinkEmail.set(null);
    }

    const user = await this.ensureProfile(signedInUser);
    const token = await signedInUser.getIdToken();
    this.persistSession(user, token);
    this.authError.set('');
    return { token, user };
  }

  private async persistFirebaseUser(firebaseUser: FirebaseUser): Promise<void> {
    const user = await this.ensureProfile(firebaseUser);
    const token = await firebaseUser.getIdToken();
    this.persistSession(user, token);
  }

  private async ensureProfile(firebaseUser: FirebaseUser): Promise<User> {
    const { doc, getDoc, getFirestore, serverTimestamp, setDoc } = await import('firebase/firestore');
    const profileRef = doc(getFirestore(await this.getFirebaseApp()), 'users', firebaseUser.uid);
    const snapshot = await getDoc(profileRef);
    let profile: UserProfileDocument;

    if (!snapshot.exists()) {
      profile = {
        role: 'student',
        name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'FoodPoint Student',
        email: firebaseUser.email || '',
        phoneNumber: firebaseUser.phoneNumber || '',
        photoURL: firebaseUser.photoURL || ''
      };
      await setDoc(profileRef, { ...profile, createdAt: serverTimestamp() });
    } else {
      profile = snapshot.data() as UserProfileDocument;
    }

    return {
      id: firebaseUser.uid,
      name: profile.name || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'FoodPoint Student',
      email: profile.email || firebaseUser.email || '',
      phoneNumber: profile.phoneNumber || firebaseUser.phoneNumber || '',
      photoURL: profile.photoURL || firebaseUser.photoURL || '',
      emailVerified: firebaseUser.emailVerified,
      role: profile.role === 'owner' ? 'owner' : 'student'
    };
  }

  private persistSession(user: User, token: string): void {
    this.token.set(token);
    this.currentUser.set(user);
    this.writeStorage(TOKEN_KEY, token);
    this.writeStorage(STORAGE_KEY, JSON.stringify(user));
  }

  private clearSession(): void {
    this.removeStorage(STORAGE_KEY);
    this.removeStorage(TOKEN_KEY);
    this.currentUser.set(null);
    this.token.set(null);
    this.phoneConfirmation = null;
  }

  private async sendPhoneOtp(phoneNumber: string): Promise<void> {
    if (!/^\+[1-9]\d{1,14}$/.test(phoneNumber.trim())) {
      throw new Error('Enter a valid phone number with country code.');
    }

    const auth = await this.getAuthInstance();
    const verifier = await this.ensureRecaptcha();
    const { signInWithPhoneNumber } = await import('firebase/auth');
    this.phoneConfirmation = await signInWithPhoneNumber(auth, phoneNumber.trim(), verifier);
  }

  private async confirmPhoneOtp(otp: string): Promise<FirebaseUser> {
    if (!this.phoneConfirmation) {
      throw new Error('Request a verification code before submitting it.');
    }
    return (await this.phoneConfirmation.confirm(otp)).user;
  }

  private async ensureRecaptcha(): Promise<RecaptchaVerifier> {
    if (!this.recaptchaVerifier) {
      const [auth, sdk] = await Promise.all([this.getAuthInstance(), import('firebase/auth')]);
      this.recaptchaVerifier = new sdk.RecaptchaVerifier(auth, 'phone-recaptcha-container', {
        size: 'invisible',
        callback: () => undefined
      });
      await this.recaptchaVerifier.render();
    }
    return this.recaptchaVerifier;
  }

  private async sendMagicLink(email: string): Promise<void> {
    const auth = await this.getAuthInstance();
    const { sendSignInLinkToEmail } = await import('firebase/auth');
    await sendSignInLinkToEmail(auth, email.trim(), this.actionCodeSettings);
    this.writeStorage(EMAIL_LINK_KEY, email.trim());
  }

  private async completeMagicLink(email: string): Promise<FirebaseUser> {
    const auth = await this.getAuthInstance();
    const { isSignInWithEmailLink, signInWithEmailLink } = await import('firebase/auth');
    if (!isSignInWithEmailLink(auth, window.location.href)) {
      throw new Error('This sign-in link is not valid for this device.');
    }
    const address = email.trim() || this.readStorage(EMAIL_LINK_KEY);
    if (!address) throw new Error('Enter the email address where you received the sign-in link.');
    const result = await signInWithEmailLink(auth, address, window.location.href);
    this.removeStorage(EMAIL_LINK_KEY);
    return result.user;
  }

  private async rememberPendingCredential(error: unknown, providerId: string): Promise<void> {
    if (this.errorCode(error) !== 'auth/account-exists-with-different-credential' || !(error instanceof Error)) {
      return;
    }

    const sdk = await import('firebase/auth');
    const firebaseError = error as Parameters<typeof sdk.GoogleAuthProvider.credentialFromError>[0];
    const credential = providerId === 'google.com'
      ? sdk.GoogleAuthProvider.credentialFromError(firebaseError)
      : providerId === 'phone'
        ? sdk.PhoneAuthProvider.credentialFromError(firebaseError)
        : sdk.OAuthProvider.credentialFromError(firebaseError);
    if (!credential) return;

    this.pendingCredential = credential;
    const customData = (error as Error & { customData?: { email?: string } }).customData;
    this.pendingLinkEmail.set(customData?.email || null);
  }

  private errorCode(error: unknown): string {
    return typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  }

  private isMobileBrowser(): boolean {
    return typeof navigator !== 'undefined' && /android|iphone|ipad|ipod/i.test(navigator.userAgent);
  }

  private getFirebaseApp(): Promise<FirebaseApp> {
    if (!this.hasFirebaseConfig()) {
      return Promise.reject(new Error('Firebase is not configured for this deployment.'));
    }
    if (this.firebaseApp) return Promise.resolve(this.firebaseApp);
    if (!this.firebaseAppPromise) {
      this.firebaseAppPromise = import('firebase/app').then((sdk) => {
        const app = sdk.getApps().length
          ? sdk.getApp()
          : sdk.initializeApp(environment.firebaseConfig as FirebaseOptions);
        this.firebaseApp = app;
        return app;
      });
    }
    return this.firebaseAppPromise;
  }

  private getAuthInstance(): Promise<Auth> {
    if (this.authInstance) return Promise.resolve(this.authInstance);
    if (!this.authPromise) {
      this.authPromise = Promise.all([this.getFirebaseApp(), import('firebase/auth')]).then(([app, sdk]) => {
        const auth = sdk.getAuth(app);
        this.authInstance = auth;
        return auth;
      });
    }
    return this.authPromise;
  }

  private hasFirebaseConfig(): boolean {
    const config = environment.firebaseConfig;
    return Boolean(
      config.apiKey &&
      config.authDomain &&
      config.projectId &&
      config.appId &&
      ![config.apiKey, config.authDomain, config.projectId, config.appId]
        .some((value) => value.startsWith('YOUR_'))
    );
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      this.authError.set('This browser could not save sign-in data. Keep this page open to finish signing in.');
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      this.authError.set('This browser could not clear saved sign-in data.');
    }
  }
}
