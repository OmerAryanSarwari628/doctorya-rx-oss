import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import SignUpPage from './SignUpPage';
import { BrowserRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';

// Mock AuthService
vi.mock('../services/AuthService', () => ({
    AuthService: {
        register: vi.fn(),
        login: vi.fn()
    }
}));

// Helper to render and navigate to Step 3
const renderStep3 = () => {
    render(
        <I18nextProvider i18n={i18n}>
            <BrowserRouter>
                <SignUpPage />
            </BrowserRouter>
        </I18nextProvider>
    );

    // Step 1: Fill required fields
    fireEvent.change(screen.getByPlaceholderText(/Clinic Name \(English\)/i), { target: { value: 'Test Clinic' } });
    fireEvent.change(screen.getByPlaceholderText(/Doctor's Name \(English\)/i), { target: { value: 'Dr. Test' } });
    fireEvent.change(screen.getByPlaceholderText(/Specialty \(English\)/i), { target: { value: 'General' } });
    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));

    // Step 2: Fill required fields
    fireEvent.change(screen.getByPlaceholderText(/e.g. Kabul/i), { target: { value: 'Kabul' } });
    fireEvent.change(screen.getByPlaceholderText(/e.g. 0799/i), { target: { value: '0799123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
};

describe('SignUpPage Step 3 Validation', () => {
    it('Step3 initial render shows no validation errors', () => {
        renderStep3();

        // Assert Step 3 is visible
        expect(screen.getByText(/Account Credentials/i)).toBeInTheDocument();

        // Assert NO error messages are visible
        const usernameInput = screen.getByPlaceholderText(/Username/i);
        const passwordInput = screen.getByPlaceholderText(/Password/i);
        const confirmPasswordInput = screen.getByPlaceholderText(/Confirm Password/i);

        // Check for absence of red border class
        expect(usernameInput).not.toHaveClass('border-red-500');
        expect(passwordInput).not.toHaveClass('border-red-500');
        expect(confirmPasswordInput).not.toHaveClass('border-red-500');

        // Check for absence of error text
        expect(screen.queryByText(/Please enter a username/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/Please enter a password/i)).not.toBeInTheDocument();
    });

    it('shows errors only after submit attempt', () => {
        renderStep3();

        // Click Sign Up with empty fields
        fireEvent.click(screen.getByRole('button', { name: /Sign Up/i }));

        // Assert errors ARE visible
        expect(screen.getByText(/Please enter a username/i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/Username/i)).toHaveClass('border-red-500');
        expect(screen.getByText(/Please enter a password/i)).toBeInTheDocument();
    });

    it('shows error when field is touched and invalid', () => {
        renderStep3();

        const usernameInput = screen.getByPlaceholderText(/Username/i);

        // Focus and Blur without typing
        fireEvent.focus(usernameInput);
        fireEvent.blur(usernameInput);

        // Assert error is visible
        expect(screen.getByText(/Please enter a username/i)).toBeInTheDocument();
        expect(usernameInput).toHaveClass('border-red-500');
    });

    it('does not show password mismatch when fields are empty', () => {
        renderStep3();

        // Ensure no mismatch error initially
        expect(screen.queryByText(/Passwords do not match/i)).not.toBeInTheDocument();

        // Click Sign Up
        fireEvent.click(screen.getByRole('button', { name: /Sign Up/i }));

        // Should show required errors, but NOT mismatch error if logic is correct?
        // Actually, if they are empty, "Required" takes precedence usually.
        // But the requirement says "must NOT be shown when both fields are empty".
        expect(screen.queryByText(/Passwords do not match/i)).not.toBeInTheDocument();
    });
});
