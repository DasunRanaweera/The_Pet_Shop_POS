import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import authReducer from '@/features/auth/authSlice';
import AppRoutes from '@/routes/AppRoutes';

function renderAuthenticated(route) {
  const testStore = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: { id: '1', name: 'Kasun Silva', email: 'admin@pawstock.lk', role: 'admin' },
        permissions: [
          'dashboard:view',
          'products:read',
          'products:write',
          'categories:manage',
          'brands:manage',
          'barcode:manage',
        ],
        businessSettings: { shopName: 'PawStock Pet Shop', currency: 'LKR' },
        isAuthenticated: true,
        initializing: false,
        loading: false,
        error: null,
      },
    },
  });

  return render(
    <Provider store={testStore}>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </Provider>
  );
}

describe('Phase 2 Product & Barcode UI Routes', () => {
  test('renders product registration form with variant fields', () => {
    renderAuthenticated('/products/new');
    expect(screen.getByText(/Register New Product/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Product Name/i)).toBeInTheDocument();
    expect(screen.getByText(/Product Variants/i)).toBeInTheDocument();
  });

  test('renders barcode management scanner input and print queue', () => {
    renderAuthenticated('/barcode');
    expect(screen.getByText(/Barcode Management & Label Printing/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Barcode scanner input/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Print Labels/i })).toBeInTheDocument();
  });
});
