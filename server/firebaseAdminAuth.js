function createAuthError(code, message) {
  return Object.assign(new Error(message), { code });
}

async function readJson(response, serviceName) {
  try {
    return await response.json();
  } catch {
    throw createAuthError(
      'admin-auth/unavailable',
      `${serviceName} returned an invalid response.`
    );
  }
}

export async function verifyNewsImportAdmin(idToken, apiKey) {
  if (!apiKey || apiKey.length > 256) {
    throw createAuthError(
      'admin-auth/configuration',
      'Firebase web API configuration is missing.'
    );
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    'aspirant-s-brief';

  let identityResponse;
  try {
    identityResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(10_000),
      }
    );
  } catch (error) {
    throw createAuthError(
      'admin-auth/unavailable',
      `Firebase Authentication could not be reached: ${error.message}`
    );
  }

  if (!identityResponse.ok) {
    const identityError = await readJson(identityResponse, 'Firebase Authentication');
    const message = identityError?.error?.message;
    if (identityResponse.status === 400 && message === 'INVALID_ID_TOKEN') {
      throw createAuthError('auth/invalid-id-token', 'The Firebase ID token is invalid.');
    }
    throw createAuthError(
      'admin-auth/unavailable',
      `Firebase Authentication rejected the verification request (${message || identityResponse.status}).`
    );
  }

  const identityData = await readJson(identityResponse, 'Firebase Authentication');
  const user = identityData.users?.[0];
  if (!user?.localId) {
    throw createAuthError('auth/invalid-id-token', 'The Firebase ID token is invalid.');
  }

  if (typeof user.customAttributes === 'string') {
    try {
      if (JSON.parse(user.customAttributes).admin === true) return true;
    } catch {
      // An absent or malformed custom-claims payload does not grant admin access.
    }
  }

  let profileResponse;
  try {
    const profileUrl = new URL(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(user.localId)}`
    );
    profileResponse = await fetch(profileUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw createAuthError(
      'admin-auth/unavailable',
      `Firebase Firestore could not be reached: ${error.message}`
    );
  }

  if (profileResponse.status === 401) {
    throw createAuthError('auth/invalid-id-token', 'The Firebase ID token is invalid.');
  }
  if (profileResponse.status === 403 || profileResponse.status === 404) return false;
  if (!profileResponse.ok) {
    throw createAuthError(
      'admin-auth/unavailable',
      `Firebase Firestore could not verify the administrator profile (${profileResponse.status}).`
    );
  }

  const profile = await readJson(profileResponse, 'Firebase Firestore');
  return profile.fields?.role?.stringValue === 'admin';
}
