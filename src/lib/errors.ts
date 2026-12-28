/** Erreur métier : un numéro WhatsApp est déjà rattaché à un autre tenant. */
export class PhoneNumberAlreadyConnectedError extends Error {
  constructor() {
    super('Ce numéro WhatsApp est déjà connecté à un autre compte AutoCM.');
    this.name = 'PhoneNumberAlreadyConnectedError';
  }
}

export class AppConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppConfigurationError';
  }
}
