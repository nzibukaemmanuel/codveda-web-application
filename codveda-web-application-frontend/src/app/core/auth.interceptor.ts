import { HttpInterceptorFn } from '@angular/common/http';

// Reads storage directly (not AuthService) to avoid a circular dependency with GraphqlService/HttpClient.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('codveda.token');
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};
