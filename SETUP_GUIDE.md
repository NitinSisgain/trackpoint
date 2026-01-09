# LeadFlow Backend Setup Guide

## Quick Start

### 1. Backend Setup

```bash
cd LeadFlowBAckendNodejs
npm install
```

Create `.env` file:
```env
PORT=9200
NODE_ENV=production
BASE_URL=https://sisgain.com:9200
MONGODB_URI=mongodb+srv://nitinsisgain:Sisgain@123@leadflowcluster.biixuvt.mongodb.net/?appName=LeadFlowCluster
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-email-password
EMAIL_FROM=noreply@sisgain.com
FRONTEND_URL=http://localhost:5173
```

Seed the database:
```bash
npm run seed
```

Start the backend:
```bash
npm start
# or for development
npm run dev
```

Backend will be available at:
- API: http://localhost:9200/api
- Swagger Docs: http://localhost:9200/api-docs

### 2. Frontend Setup

The frontend is already configured to connect to the backend. Update the API URL in `src/lib/api.ts` if needed:

```typescript
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://sisgain.com:9200/api';
```

Or create a `.env` file in the frontend root:
```env
VITE_API_BASE_URL=http://localhost:9200/api
```

### 3. Default Login Credentials

After seeding the database:
- Email: `admin@sisgain.com`
- Password: `admin123`

**⚠️ CHANGE THIS PASSWORD IMMEDIATELY AFTER FIRST LOGIN!**

### 4. Testing the Integration

1. Start the backend server
2. Start the frontend (`npm run dev` in the root directory)
3. Navigate to http://localhost:5173/login
4. Login with admin credentials
5. The sidebar should now render based on permissions from the backend
6. You can create leads, manage users, and configure roles through the UI

## API Endpoints

All endpoints are documented in Swagger UI at: http://localhost:9200/api-docs

### Authentication
- POST `/api/auth/login` - Login
- POST `/api/auth/forgot-password` - Request password reset
- POST `/api/auth/reset-password` - Reset password
- GET `/api/auth/me` - Get current user

### Users
- GET `/api/users` - List users (requires `users.view`)
- POST `/api/users` - Create user (requires `users.create`)
- GET `/api/users/:id` - Get user
- PUT `/api/users/:id` - Update user (requires `users.update`)
- PATCH `/api/users/:id/status` - Update status
- DELETE `/api/users/:id` - Delete user (requires `users.delete`)

### Roles
- GET `/api/roles` - List roles (requires `roles.view`)
- POST `/api/roles` - Create role (requires `roles.create`)
- GET `/api/roles/:id` - Get role
- PUT `/api/roles/:id` - Update role (requires `roles.update`)
- PATCH `/api/roles/:id/permissions` - Update permissions (requires `roles.update`)
- DELETE `/api/roles/:id` - Delete role (requires `roles.delete`)

### Leads
- GET `/api/leads` - List leads (requires `leads.view`)
- POST `/api/leads` - Create lead (requires `leads.create`)
- GET `/api/leads/:id` - Get lead
- PUT `/api/leads/:id` - Update lead (requires `leads.update`)
- POST `/api/leads/:id/assign` - Assign lead (requires `leads.assign`)
- PATCH `/api/leads/:id/status` - Change status (requires `leads.update`)
- DELETE `/api/leads/:id` - Delete lead (requires `leads.delete`)

## Permission System

The system uses a fully dynamic permission-based access control. Permissions are stored in the database as key-value pairs:

```json
{
  "leads.view": true,
  "leads.create": true,
  "leads.update": true,
  "leads.delete": false,
  "users.manage": true,
  "*": false  // Wildcard for all permissions
}
```

### Common Permission Keys:
- `leads.view`, `leads.create`, `leads.update`, `leads.delete`, `leads.assign`
- `users.view`, `users.create`, `users.update`, `users.delete`
- `roles.view`, `roles.create`, `roles.update`, `roles.delete`
- `*` or `all` - Full access to everything

Admin role has `"*": true` which grants all permissions.

## Frontend Integration

The frontend has been updated to:
1. Use real API for authentication (Login page)
2. Store JWT token, user, role, and permissions in localStorage
3. Render sidebar navigation based on permissions from backend
4. Use API client (`src/lib/api.ts`) for all API calls

### Key Changes:
- `src/lib/api.ts` - API client for backend communication
- `src/pages/Login.tsx` - Now uses real API instead of mock data
- `src/components/DashboardLayout.tsx` - Uses permissions from backend to filter navigation
- `src/lib/mockData.ts` - Updated to work with real user data from API

## Troubleshooting

### Backend won't start
- Check MongoDB connection string in `.env`
- Ensure MongoDB cluster allows connections from your IP
- Check if port 9200 is available

### Login fails
- Verify backend is running
- Check browser console for errors
- Verify API URL in frontend `.env` or `src/lib/api.ts`
- Check backend logs for authentication errors

### Permissions not working
- Ensure user has a valid role assigned
- Check role permissions in database
- Verify JWT token is being sent in requests
- Check browser localStorage for permissions

### Swagger not loading
- Ensure backend is running
- Navigate to http://localhost:9200/api-docs
- Check backend console for errors

## Production Deployment

1. Update `.env` with production values
2. Set `NODE_ENV=production`
3. Update `BASE_URL` to production URL
4. Set strong `JWT_SECRET`
5. Configure email service (EMAIL_HOST, EMAIL_USER, EMAIL_PASS)
6. Enable HTTPS
7. Set up proper CORS configuration
8. Use process manager (PM2) for Node.js
9. Set up MongoDB connection pooling
10. Enable logging and monitoring

## Support

For issues or questions, check:
- Swagger API documentation at `/api-docs`
- Backend logs
- Browser console (frontend)
- MongoDB logs









