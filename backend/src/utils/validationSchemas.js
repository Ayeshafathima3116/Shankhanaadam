import { z } from 'zod';

export const registrationSchema = z.object({
  surname: z
    .string()
    .trim()
    .min(1, 'Surname is required.')
    .max(80, 'Surname cannot exceed 80 characters.')
    .refine((val) => !/\d/.test(val), 'Surname cannot contain numbers.'),
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(140, 'Full name cannot exceed 140 characters.')
    .refine((val) => !/\d/.test(val), 'Full name cannot contain numbers.'),
  dob: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Valid date of birth is required.',
  }),
  age: z.coerce
    .number()
    .int('Age must be a whole number.')
    .min(10, 'Participant age must be 10 years or above (10+ years).')
    .max(120, 'Please enter a valid participant age (10–120 years).'),
  gender: z.enum(['Male', 'Female', 'Other'], {
    errorMap: () => ({ message: 'Gender must be Male, Female, or Other.' }),
  }),
  bloodGroup: z
    .enum(['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
    .optional()
    .default(''),
  aadhaar: z
    .string()
    .trim()
    .regex(/^\d{12}$/, 'Aadhaar number must be exactly 12 digits.'),
  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits.'),
  email: z.string().trim().email('Please provide a valid email address.').max(160),
  physicallyFit: z.enum(['Yes', 'No'], {
    errorMap: () => ({ message: 'Please indicate physical fitness (Yes or No).' }),
  }),
  ownRisk: z.literal('Yes', {
    errorMap: () => ({
      message: 'Confirming participation at your own risk (Yes) is required.',
    }),
  }),
  state: z.string().trim().min(2, 'State is required.').max(80),
  district: z.string().trim().min(2, 'District is required.').max(80),
  city: z.string().trim().min(2, 'City or town is required.').max(80),
  address: z
    .string()
    .trim()
    .min(8, 'Postal address must be at least 8 characters.')
    .max(400),
  experienceLevel: z
    .string()
    .trim()
    .min(2, 'Conch-blowing experience category is required.')
    .max(120),
  yearsOfExperience: z.coerce
    .number()
    .min(0, 'Years of experience cannot be negative.')
    .max(100, 'Years of experience cannot exceed 100.'),
  emergencyContactName: z
    .string()
    .trim()
    .min(2, 'Emergency contact name is required.')
    .max(120)
    .refine((val) => !/\d/.test(val), 'Emergency contact name cannot contain numbers.'),
  emergencyContactPhone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Emergency contact mobile must be 10 digits.'),
  accommodationNeed: z
    .enum(['Not Required', 'Requested (Subject to Availability)'])
    .optional()
    .default('Not Required'),
  registrationCategory: z
    .enum(['Individual', 'Group / Mandali'])
    .optional()
    .default('Individual'),
  groupName: z.string().trim().max(140).optional().default(''),
  guardianName: z.string().trim().max(140).optional().default(''),
  travelMode: z
    .enum(['', 'Private Car', 'Organized Bus', 'Public Transport'])
    .optional()
    .default(''),
  arrivalDate: z.string().trim().max(20).optional().default(''),
  confirmConchAndId: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === undefined || v === true || v === 'true' || v === 'on'),
  confirmForestCurfew: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === undefined || v === true || v === 'true' || v === 'on'),
  confirmZeroPlastic: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === undefined || v === true || v === 'true' || v === 'on'),
  consent: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true' || v === 'on')
    .refine((v) => v === true, {
      message: 'Privacy and participation consent must be accepted.',
    }),
  eventCode: z.string().trim().toUpperCase().optional(),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Valid email is required.'),
  password: z.string().min(6, 'Password is required.'),
});

export const queryCreateSchema = z.object({
  participantId: z.string().trim().max(30).optional().default(''),
  name: z.string().trim().min(2, 'Name is required.').max(120),
  email: z.string().trim().email('Valid email address is required.').max(160),
  mobileNumber: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((v) => v === '' || /^\d{10}$/.test(v), {
      message: 'Mobile number must be 10 digits if provided.',
    }),
  subject: z.string().trim().min(3, 'Subject is required.').max(200),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(3000),
});

export const attendanceMarkSchema = z.object({
  participantId: z.string().trim().min(4, 'Participant ID is required.'),
  attendanceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Attendance date must be YYYY-MM-DD.'),
  status: z.enum(['Present', 'Revoked']).optional().default('Present'),
  notes: z.string().trim().max(300).optional().default(''),
});

const announcementTranslationItemSchema = z
  .object({
    title: z.string().trim().max(220).optional().default(''),
    message: z.string().trim().max(2400).optional().default(''),
  })
  .optional();

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(180),
  message: z.string().trim().min(5).max(2000),
  translations: z
    .object({
      en: announcementTranslationItemSchema,
      te: announcementTranslationItemSchema,
      hi: announcementTranslationItemSchema,
      kn: announcementTranslationItemSchema,
      ta: announcementTranslationItemSchema,
      mr: announcementTranslationItemSchema,
    })
    .optional(),
  category: z
    .enum(['General', 'Schedule', 'Registration', 'Venue', 'Advisory'])
    .optional()
    .default('General'),
  priority: z.enum(['normal', 'important']).optional().default('normal'),
  isPublished: z.boolean().optional().default(false),
});

export const eventSchema = z.object({
  eventName: z.string().trim().min(3).max(180),
  eventCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,12}$/, 'Event code must be 2–12 alphanumeric characters.'),
  year: z.coerce.number().int().min(2025).max(2100),
  startDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid start date'),
  endDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid end date'),
  venue: z.string().trim().min(3).max(240),
  description: z.string().trim().max(2000).optional().default(''),
  status: z
    .enum(['upcoming', 'open', 'ongoing', 'completed', 'archived'])
    .optional()
    .default('upcoming'),
  registrationOpenDate: z.string().optional().nullable(),
  registrationCloseDate: z.string().optional().nullable(),
  isCurrent: z.boolean().optional().default(false),
  eventDatesList: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
});

export const adminCreateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Valid email address is required.').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128),
  role: z.enum([
    'Super Admin',
    'Registration Admin',
    'Attendance Coordinator',
    'Gallery Manager',
  ]),
});

export const adminUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z
    .enum([
      'Super Admin',
      'Registration Admin',
      'Attendance Coordinator',
      'Gallery Manager',
    ])
    .optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

export const changeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long.')
    .max(128),
});

export const youtubeVideoCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Video title must be at least 2 characters.')
    .max(160, 'Video title cannot exceed 160 characters.'),
  youtubeUrl: z
    .string()
    .trim()
    .min(1, 'YouTube URL is required.')
    .max(500, 'YouTube URL is too long.'),
  description: z.string().trim().max(1000).optional().default(''),
  caption: z.string().trim().max(600).optional(),
  category: z.string().trim().max(80).optional().default('Video Previews'),
  eventYear: z.coerce
    .number()
    .int('Event year must be a whole year.')
    .min(2000, 'Event year must be 2000 or later.')
    .max(2100, 'Event year cannot exceed 2100.')
    .optional()
    .default(2027),
  isFeatured: z.coerce.boolean().optional().default(false),
  isPublished: z.coerce.boolean().optional().default(true),
});

export const youtubeVideoUpdateSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  youtubeUrl: z.string().trim().min(1).max(500).optional(),
  description: z.string().trim().max(1000).optional(),
  caption: z.string().trim().max(600).optional(),
  category: z.string().trim().max(80).optional(),
  eventYear: z.coerce.number().int().min(2000).max(2100).optional(),
  isFeatured: z.coerce.boolean().optional(),
  isPublished: z.coerce.boolean().optional(),
});

export const youtubeVideoStatusSchema = z
  .object({
    isPublished: z.coerce.boolean().optional(),
    isFeatured: z.coerce.boolean().optional(),
  })
  .refine(
    (v) => v.isPublished !== undefined || v.isFeatured !== undefined,
    'Provide isPublished or isFeatured.'
  );
