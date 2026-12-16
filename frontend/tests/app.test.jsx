import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from '../src/store/store';
import { AdminLoginPage, ManagerLoginPage, EmployeeLoginPage, RegisterPage } from '../src/pages/public/RoleLoginPages';
import { formatINR } from '../src/utils/format';

const renderWithProviders = (ui) => {
  const qc = new QueryClient();
  return render(
    <Provider store={store}>
      <QueryClientProvider client={qc}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
};

describe('IntelliStock Frontend Portals & Utilities', () => {
  it('renders separate Admin, Manager, and Employee login pages with unique branding and demo autofill', () => {
    const { unmount } = renderWithProviders(<AdminLoginPage />);
    expect(screen.getByText(/Admin Control Center/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Auto-fill Demo Credentials/i));
    expect(screen.getByPlaceholderText('admin@intellistock.demo').value).toBe('admin@intellistock.demo');
    unmount();

    const m = renderWithProviders(<ManagerLoginPage />);
    expect(screen.getByText(/Manager Operations Portal/i)).toBeInTheDocument();
    m.unmount();

    renderWithProviders(<EmployeeLoginPage />);
    expect(screen.getByText(/Employee Personal Workstation/i)).toBeInTheDocument();
  });

  it('renders First-Time Admin Registration page on /register', () => {
    renderWithProviders(<RegisterPage />);
    expect(screen.getByText(/Checking database setup status/i)).toBeInTheDocument();
  });

  it('formats currency in Indian Rupees (INR) accurately', () => {
    const formatted = formatINR(125000.5);
    expect(formatted).toContain('1,25,000.50');
  });
});
