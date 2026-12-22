import React, { useState, useEffect, useRef } from 'react';
import LanguageToggle from './LanguageToggle';
import ThemeToggle from './ThemeToggle';

const FloatingToggles = () => {
    const [isVisible, setIsVisible] = useState(true);
    const lastScrollYRef = useRef(0);

    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;
            
            // Show if near top OR scrolling up
            if (currentScrollY < 20 || currentScrollY < lastScrollYRef.current) {
                setIsVisible(true);
            } else {
                // Hide if scrolling down AND past threshold
                setIsVisible(false);
            }
            lastScrollYRef.current = currentScrollY;
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        <div 
            className={`fixed top-6 right-6 z-50 flex items-center space-x-3 transition-all duration-300 ease-in-out ${
                isVisible 
                    ? 'opacity-100 pointer-events-auto translate-y-0' 
                    : 'opacity-0 pointer-events-none -translate-y-2'
            }`}
        >
            <LanguageToggle className="bg-white/80 dark:bg-gray-800/80 shadow-lg backdrop-blur-md border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200" />
            <ThemeToggle className="bg-white/80 dark:bg-gray-800/80 shadow-lg backdrop-blur-md border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200" />
        </div>
    );
};

export default FloatingToggles;
