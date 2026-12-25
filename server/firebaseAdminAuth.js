import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function getAdminApp() {
  const existing = getApps().find((app) => app.name === 'admin-news-import');
  if (existing) return existing;

  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    process.env.VITE_FIREBASE_PROJECT_ID;

  return initializeApp(
    {
      credential: applicationDefault(),
      ...(projectId ? { projectId } : {}),
    },
    'admin-news-import'
  );
}

export async function verifyNewsImportAdmin(idToken) {
  const app = getAdminApp();
  const decodedToken = await getAuth(app).verifyIdToken(idToken);

  if (decodedToken.admin === true) return true;

  const userSnapshot = await getFirestore(app).collection('users').doc(decodedToken.uid).get();
  return userSnapshot.exists && userSnapshot.data()?.role === 'admin';
}
