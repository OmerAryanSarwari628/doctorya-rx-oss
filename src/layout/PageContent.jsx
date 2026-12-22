import React from 'react';

const PageContent = ({ children }) => (
    <main className="min-h-[calc(100vh-4rem)] overflow-x-hidden bg-slate-50 p-4 transition-colors dark:bg-slate-950 md:p-5 print:min-h-0 print:overflow-visible print:bg-white print:p-0">
        {children}
    </main>
);

export default PageContent;
