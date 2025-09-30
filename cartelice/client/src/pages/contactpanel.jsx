import React from "react";

const ContactPanel = ({ isOpen, anchorRef, onClose }) => {
    if (!isOpen) return null;

    const rect = anchorRef?.current?.getBoundingClientRect();
    const left = rect ? rect.right + 15 : 150;
    const bottom = rect ? window.innerHeight - rect.top - rect.height : 70;

    return (
        <div
            className="fixed inset-0 z-[60]"
            onClick={onClose}
        >
            <div
                id="contact-panel"
                className="fixed w-[250px] bg-white rounded-lg shadow-xl p-4 z-[70]"
                style={{
                    left: `${left}px`,
                    bottom: `${bottom}px`,
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <h3 className="text-h6 font-bold mb-2">聯絡我們</h3>
                <p className="text-sm text-gray-700">📧 Email: support@example.com</p>
                <p className="text-sm text-gray-700">📞 電話: (02) 1234-5678</p>
                <button
                    onClick={(e) => { e.stopPropagation(); onClose(); }} 
                    className="mt-3 w-full px-3 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
                >
                    關閉
                </button>
            </div>
        </div>
    );
};

export default ContactPanel;
