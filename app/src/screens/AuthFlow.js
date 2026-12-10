// Signed-out flow: Landing page first, then the Sign in screen (with Back).
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import LandingScreen from './LandingScreen';
import SignInScreen from './SignInScreen';

export default function AuthFlow() {
  const [step, setStep] = useState('landing'); // landing | signin

  // Android back button on the sign-in screen goes back to the landing page.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'signin') {
        setStep('landing');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [step]);

  return step === 'landing' ? (
    <LandingScreen onSignIn={() => setStep('signin')} />
  ) : (
    <SignInScreen onBack={() => setStep('landing')} />
  );
}
