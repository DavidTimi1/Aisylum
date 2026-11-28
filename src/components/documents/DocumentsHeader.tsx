import React from 'react';

const DocumentsHeader: React.FC = () => {
    return (
        <div className="mb-8">
            <h1 className="text-2xl text-foreground montserrat-font mb-2">Documents</h1>
            <p className="text-foreground/60 mb-6">
                Manage, translate, and summarize your documents privately
            </p>
        </div>
    );
};

export default DocumentsHeader;
