import React from 'react';

export const Layout = ({ children }: { children: React.ReactNode }) => {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#e2e8f0' }}>
        <main>{children}</main>
      </body>
    </html>
  );
};

export default Layout;
