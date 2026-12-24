const KEY = 'signed-in';

/**
 * Signing in belongs to one browser tab. The server's cookie outlives the tab, so without this,
 * the next person to open the app would find the last one, perhaps a parent, still signed in.
 */
export const tab = {
  signedIn: (): boolean => sessionStorage.getItem(KEY) !== null,
  signIn: (): void => sessionStorage.setItem(KEY, 'yes'),
  signOut: (): void => sessionStorage.removeItem(KEY),
};
