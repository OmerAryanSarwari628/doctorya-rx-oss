import React from 'react';

const MobileBlockedScreen = () => {
    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-gray-100 p-6 text-center" dir="rtl">
            <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl border border-gray-200">
                <h1 className="mb-4 text-2xl font-bold text-gray-900">
                    دستگاه شما کوچک است
                </h1>
                
                <p className="mb-6 text-lg leading-relaxed text-gray-600">
                    این برنامه برای لپتاپ و تبلت ساخته شده است. لطفاً با صفحه بزرگ‌تر وارد شوید.
                </p>
                
                <div className="mt-4 border-t border-gray-100 pt-4">
                    <p className="text-sm text-gray-400">
                        حداقل عرض پیشنهادی: 768 پیکسل
                    </p>
                </div>
            </div>
        </div>
    );
};

export default MobileBlockedScreen;
