import latestVersion from 'latest-version';

export const checkPackage = async (_: any, { packageNames }: { packageNames: string | string[] }) => {
  const names = (Array.isArray(packageNames) ? packageNames : [packageNames]).filter(
    (name) => name !== 'realtime-sync'
  );

  if (names.length === 0) {
    return {
      name: 'checkPackage',
      status: 'ok',
    };
  }

  if (names.length > 1) {
    await Promise.all(names.map((packageName) => latestVersion(packageName)));
  } else {
    await latestVersion(names[0]);
  }

  return {
    name: 'checkPackage',
    status: 'ok',
  };
};
