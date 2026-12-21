import React from 'react';

export const SafeAreaView = ({ children, style, ...props }) => (
  <div style={{ boxSizing: 'border-box', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', ...style }} {...props}>
    {children}
  </div>
);

export const useSafeAreaInsets = () => ({ top: 0, right: 0, bottom: 0, left: 0 });
