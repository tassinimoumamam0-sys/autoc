import { z } from 'zod';
import {
  MAX_BUSINESS_NAME_LENGTH,
  MAX_SYSTEM_PROMPT_LENGTH,
  MIN_SYSTEM_PROMPT_LENGTH,
} from './prompts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emailField = z
  .string()
  .trim()
  .min(1, 'L’adresse email est requise.')
  .max(254, 'L’adresse email est trop longue.')
  .regex(EMAIL_REGEX, 'Adresse email invalide.');

export const registerSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères.')
    .max(200, 'Le mot de passe est trop long.'),
  business_name: z
    .string()
    .trim()
    .min(2, 'Le nom de l’entreprise doit contenir au moins 2 caractères.')
    .max(MAX_BUSINESS_NAME_LENGTH, `Le nom de l’entreprise ne doit pas dépasser ${MAX_BUSINESS_NAME_LENGTH} caractères.`),
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Le mot de passe est requis.').max(200),
});

export const tenantUpdateSchema = z
  .object({
    business_name: z
      .string()
      .trim()
      .min(2, 'Le nom de l’entreprise doit contenir au moins 2 caractères.')
      .max(MAX_BUSINESS_NAME_LENGTH, `Le nom de l’entreprise ne doit pas dépasser ${MAX_BUSINESS_NAME_LENGTH} caractères.`)
      .optional(),
    system_prompt: z
      .string()
      .trim()
      .min(MIN_SYSTEM_PROMPT_LENGTH, `Le prompt doit contenir au moins ${MIN_SYSTEM_PROMPT_LENGTH} caractères.`)
      .max(MAX_SYSTEM_PROMPT_LENGTH, `Le prompt ne doit pas dépasser ${MAX_SYSTEM_PROMPT_LENGTH} caractères.`)
      .optional(),
    is_active: z.boolean().optional(),
  })
  .refine(
    (data) => data.business_name !== undefined || data.system_prompt !== undefined || data.is_active !== undefined,
    { message: 'Aucune modification à enregistrer.' },
  );

const emptyStringToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalMetaId = z.preprocess(
  emptyStringToUndefined,
  z
    .string()
    .trim()
    .max(128, 'Identifiant Meta trop long.')
    .regex(/^[A-Za-z0-9_-]+$/, 'Identifiant Meta invalide.')
    .optional(),
);

export const exchangeTokenSchema = z.object({
  code: z.string().trim().min(1, 'Le code d’autorisation Meta est requis.').max(4096, 'Code Meta invalide.'),
  phone_number_id: optionalMetaId,
  waba_id: optionalMetaId,
});

export const testConnectionSchema = z.object({
  phone_number_id: z
    .string()
    .trim()
    .min(3, 'Le phone_number_id est requis.')
    .max(128, 'Le phone_number_id est trop long.')
    .regex(/^[A-Za-z0-9_-]+$/, 'Le phone_number_id contient des caractères invalides.'),
  access_token: z
    .string()
    .trim()
    .min(1, 'Le jeton d’accès WhatsApp est requis.')
    .max(4096, 'Le jeton d’accès WhatsApp est trop long.')
    .regex(/^\S+$/, 'Le jeton d’accès ne doit pas contenir d’espaces.'),
});

export const customerPhoneSchema = z
  .string()
  .trim()
  .min(1, 'Numéro client invalide.')
  .max(64, 'Numéro client invalide.')
  .regex(/^[A-Za-z0-9+_-]+$/, 'Numéro client invalide.');
