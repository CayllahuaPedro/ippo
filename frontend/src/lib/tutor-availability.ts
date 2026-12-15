export const isTutorAvailable = (
  tutorApi = process.env.NEXT_PUBLIC_TUTOR_API,
  nodeEnv = process.env.NODE_ENV,
) => Boolean(tutorApi) || nodeEnv !== "production";
