import React from 'react';
import { createRoot } from 'react-dom/client';
import Dashboard from './Dashboard';

const mount = document.getElementById('fleet-admin');

if (!mount) {
    throw new Error('Fleet administration mount point is missing.');
}

createRoot(mount).render(React.createElement(Dashboard));
