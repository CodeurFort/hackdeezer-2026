import { Redirect } from 'expo-router';

// The browser logs in to Deezer through the Vite server's popup (lib/account.ts): this screen is the phone's only.
export default function DeezerLogin() {
  return <Redirect href="/" />;
}
