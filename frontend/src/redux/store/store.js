import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import authReducer from '../slices/authSlice';
import { apiSlice } from '../slices/apiSlice';
import navReducer from '../slices/navSlice';
import offlineReducer from '../slices/offlineSlice';
import { usersApiSlice } from '../slices/usersApiSlice';

const store = configureStore({
	reducer: {
		auth: authReducer,
		[apiSlice.reducerPath]: apiSlice.reducer,
		nav: navReducer,
		offline: offlineReducer,
		users: usersApiSlice
	},
	middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
	devTools: true
});

// Without this, the refetchOnReconnect option set in apiSlice does nothing
setupListeners(store.dispatch);

export default store;
