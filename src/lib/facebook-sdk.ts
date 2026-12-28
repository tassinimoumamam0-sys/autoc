export interface FacebookLoginResponse {
  status?: string;
  authResponse?: {
    code?: string;
    accessToken?: string;
    userID?: string;
  } | null;
}

export interface FacebookLoginOptions {
  config_id: string;
  response_type: 'code';
  override_default_response_type: boolean;
  extras: {
    setup: Record<string, never>;
    featureType: string;
    sessionInfoVersion: '3';
  };
}

export interface FacebookSdk {
  init(options: { appId: string; autoLogon: boolean; xfbml: boolean; version: string }): void;
  login(callback: (response: FacebookLoginResponse) => void, options: FacebookLoginOptions): void;
}

declare global {
  interface Window {
    fbAsyncInit?: () => void;
    FB?: FacebookSdk;
  }
}

const SDK_SRC = 'https://connect.facebook.net/fr_FR/sdk.js';
const SDK_VERSION = 'v21.0';

let sdkPromise: Promise<FacebookSdk> | null = null;
let sdkAppId: string | null = null;

/**
 * Charge le SDK JavaScript Facebook (fr_FR) puis initialise FB avec l'appId public.
 * La promesse est mutualisée pour éviter d'injecter le script plusieurs fois.
 */
export function loadFacebookSdk(appId: string): Promise<FacebookSdk> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Le SDK Facebook ne peut être chargé que dans le navigateur.'));
  }
  if (!appId) {
    return Promise.reject(new Error('META_APP_ID est manquant côté serveur.'));
  }

  if (window.FB && sdkAppId === appId) {
    return Promise.resolve(window.FB);
  }
  if (sdkPromise && sdkAppId === appId) {
    return sdkPromise;
  }

  sdkAppId = appId;
  sdkPromise = new Promise<FacebookSdk>((resolve, reject) => {
    let settled = false;
    let timeoutId = 0;

    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      sdkPromise = null;
      sdkAppId = null;
      reject(error);
    };

    const succeed = () => {
      if (settled) return;
      const fb = window.FB;
      if (!fb) {
        fail(new Error('Le SDK Facebook n’est pas disponible sur cette page.'));
        return;
      }
      try {
        fb.init({ appId, autoLogon: false, xfbml: false, version: SDK_VERSION });
      } catch {
        fail(new Error('Impossible d’initialiser le SDK Facebook.'));
        return;
      }
      settled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      resolve(fb);
    };

    timeoutId = window.setTimeout(() => {
      fail(
        new Error(
          'Le SDK Facebook met trop de temps à charger. Vérifiez votre connexion ou désactivez votre bloqueur de publicité.',
        ),
      );
    }, 15_000);

    // Le SDK appelle window.fbAsyncInit dès qu'il est prêt.
    window.fbAsyncInit = () => {
      succeed();
    };

    const existingScript = document.getElementById('facebook-jssdk') as HTMLScriptElement | null;
    if (existingScript) {
      if (window.FB) {
        succeed();
        return;
      }
      existingScript.addEventListener(
        'load',
        () => {
          if (window.FB) succeed();
          else fail(new Error('Le SDK Facebook n’a pas pu être initialisé.'));
        },
        { once: true },
      );
      existingScript.addEventListener(
        'error',
        () => fail(new Error('Impossible de charger le SDK Facebook. Réessayez.')),
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.id = 'facebook-jssdk';
    script.src = SDK_SRC;
    script.async = true;
    script.defer = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      // Filet de sécurité si fbAsyncInit n'a pas été déclenché par le SDK.
      if (window.FB && !settled) succeed();
    };
    script.onerror = () => {
      script.remove();
      fail(
        new Error(
          'Impossible de charger le SDK Facebook. Un bloqueur de publicité ou un pare-feu peut en être la cause.',
        ),
      );
    };
    document.body.appendChild(script);
  });

  return sdkPromise;
}
