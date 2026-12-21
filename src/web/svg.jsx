import React from 'react';

export const Svg = ({ children, ...props }) => <svg {...props}>{children}</svg>;
export default Svg;
export const Path = (props) => <path {...props} />;
export const G = (props) => <g {...props} />;
export const Defs = (props) => <defs {...props} />;
