import { Route as rootRouteImport } from './routes/__root'
import { Route as LoginRouteImport } from './routes/login'
import { Route as DashboardRouteImport } from './routes/_dashboard'
import { Route as DashboardIndexRouteImport } from './routes/_dashboard/index'
import { Route as DashboardSlotsRouteImport } from './routes/_dashboard/slots'
import { Route as DashboardSettingsRouteImport } from './routes/_dashboard/settings'
import { Route as DashboardProductsRouteImport } from './routes/_dashboard/products'
import { Route as DashboardPrescriptionsRouteImport } from './routes/_dashboard/prescriptions'
import { Route as DashboardPaymentsRouteImport } from './routes/_dashboard/payments'
import { Route as DashboardPatientsRouteImport } from './routes/_dashboard/patients'
import { Route as DashboardOrdersRouteImport } from './routes/_dashboard/orders'
import { Route as DashboardNotificationsRouteImport } from './routes/_dashboard/notifications'
import { Route as DashboardMedicalRecordsRouteImport } from './routes/_dashboard/medical-records'
import { Route as DashboardCategoriesRouteImport } from './routes/_dashboard/categories'
import { Route as DashboardBlogsRouteImport } from './routes/_dashboard/blogs'
import { Route as DashboardAppointmentsRouteImport } from './routes/_dashboard/appointments'
import { Route as DashboardFaqsRouteImport } from './routes/_dashboard/faqs'
import { Route as DashboardChatbotRouteImport } from './routes/_dashboard/chatbot'
import { Route as DashboardReviewsRouteImport } from './routes/_dashboard/reviews'
import { Route as DashboardCouponsRouteImport } from './routes/_dashboard/coupons'
import { Route as DashboardInquiriesRouteImport } from './routes/_dashboard/inquiries'
import { Route as DashboardOpdRouteImport } from './routes/_dashboard/opd'

const LoginRoute = LoginRouteImport.update({
  id: '/login',
  path: '/login',
  getParentRoute: () => rootRouteImport,
} as any)
const DashboardRoute = DashboardRouteImport.update({
  id: '/_dashboard',
  getParentRoute: () => rootRouteImport,
} as any)
const DashboardIndexRoute = DashboardIndexRouteImport.update({
  id: '/',
  path: '/',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardSlotsRoute = DashboardSlotsRouteImport.update({
  id: '/slots',
  path: '/slots',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardSettingsRoute = DashboardSettingsRouteImport.update({
  id: '/settings',
  path: '/settings',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardProductsRoute = DashboardProductsRouteImport.update({
  id: '/products',
  path: '/products',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardPrescriptionsRoute = DashboardPrescriptionsRouteImport.update({
  id: '/prescriptions',
  path: '/prescriptions',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardPaymentsRoute = DashboardPaymentsRouteImport.update({
  id: '/payments',
  path: '/payments',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardPatientsRoute = DashboardPatientsRouteImport.update({
  id: '/patients',
  path: '/patients',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardOrdersRoute = DashboardOrdersRouteImport.update({
  id: '/orders',
  path: '/orders',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardNotificationsRoute = DashboardNotificationsRouteImport.update({
  id: '/notifications',
  path: '/notifications',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardMedicalRecordsRoute = DashboardMedicalRecordsRouteImport.update({
  id: '/medical-records',
  path: '/medical-records',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardCategoriesRoute = DashboardCategoriesRouteImport.update({
  id: '/categories',
  path: '/categories',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardBlogsRoute = DashboardBlogsRouteImport.update({
  id: '/blogs',
  path: '/blogs',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardAppointmentsRoute = DashboardAppointmentsRouteImport.update({
  id: '/appointments',
  path: '/appointments',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardFaqsRoute = DashboardFaqsRouteImport.update({
  id: '/faqs',
  path: '/faqs',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardChatbotRoute = DashboardChatbotRouteImport.update({
  id: '/chatbot',
  path: '/chatbot',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardReviewsRoute = DashboardReviewsRouteImport.update({
  id: '/reviews',
  path: '/reviews',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardCouponsRoute = DashboardCouponsRouteImport.update({
  id: '/coupons',
  path: '/coupons',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardInquiriesRoute = DashboardInquiriesRouteImport.update({
  id: '/inquiries',
  path: '/inquiries',
  getParentRoute: () => DashboardRoute,
} as any)
const DashboardOpdRoute = DashboardOpdRouteImport.update({
  id: '/opd',
  path: '/opd',
  getParentRoute: () => DashboardRoute,
} as any)

export interface FileRoutesByFullPath {
  '/': typeof DashboardIndexRoute
  '/login': typeof LoginRoute
  '/appointments': typeof DashboardAppointmentsRoute
  '/blogs': typeof DashboardBlogsRoute
  '/categories': typeof DashboardCategoriesRoute
  '/medical-records': typeof DashboardMedicalRecordsRoute
  '/notifications': typeof DashboardNotificationsRoute
  '/orders': typeof DashboardOrdersRoute
  '/patients': typeof DashboardPatientsRoute
  '/payments': typeof DashboardPaymentsRoute
  '/prescriptions': typeof DashboardPrescriptionsRoute
  '/products': typeof DashboardProductsRoute
  '/settings': typeof DashboardSettingsRoute
  '/slots': typeof DashboardSlotsRoute
  '/faqs': typeof DashboardFaqsRoute
  '/chatbot': typeof DashboardChatbotRoute
  '/reviews': typeof DashboardReviewsRoute
  '/coupons': typeof DashboardCouponsRoute
  '/inquiries': typeof DashboardInquiriesRoute
  '/opd': typeof DashboardOpdRoute
}
export interface FileRoutesByTo {
  '/login': typeof LoginRoute
  '/appointments': typeof DashboardAppointmentsRoute
  '/blogs': typeof DashboardBlogsRoute
  '/categories': typeof DashboardCategoriesRoute
  '/medical-records': typeof DashboardMedicalRecordsRoute
  '/notifications': typeof DashboardNotificationsRoute
  '/orders': typeof DashboardOrdersRoute
  '/patients': typeof DashboardPatientsRoute
  '/payments': typeof DashboardPaymentsRoute
  '/prescriptions': typeof DashboardPrescriptionsRoute
  '/products': typeof DashboardProductsRoute
  '/settings': typeof DashboardSettingsRoute
  '/slots': typeof DashboardSlotsRoute
  '/faqs': typeof DashboardFaqsRoute
  '/chatbot': typeof DashboardChatbotRoute
  '/reviews': typeof DashboardReviewsRoute
  '/coupons': typeof DashboardCouponsRoute
  '/inquiries': typeof DashboardInquiriesRoute
  '/opd': typeof DashboardOpdRoute
  '/': typeof DashboardIndexRoute
}
export interface FileRoutesById {
  __root__: typeof rootRouteImport
  '/_dashboard': typeof DashboardRouteWithChildren
  '/login': typeof LoginRoute
  '/_dashboard/appointments': typeof DashboardAppointmentsRoute
  '/_dashboard/blogs': typeof DashboardBlogsRoute
  '/_dashboard/categories': typeof DashboardCategoriesRoute
  '/_dashboard/medical-records': typeof DashboardMedicalRecordsRoute
  '/_dashboard/notifications': typeof DashboardNotificationsRoute
  '/_dashboard/orders': typeof DashboardOrdersRoute
  '/_dashboard/patients': typeof DashboardPatientsRoute
  '/_dashboard/payments': typeof DashboardPaymentsRoute
  '/_dashboard/prescriptions': typeof DashboardPrescriptionsRoute
  '/_dashboard/products': typeof DashboardProductsRoute
  '/_dashboard/settings': typeof DashboardSettingsRoute
  '/_dashboard/slots': typeof DashboardSlotsRoute
  '/_dashboard/faqs': typeof DashboardFaqsRoute
  '/_dashboard/chatbot': typeof DashboardChatbotRoute
  '/_dashboard/reviews': typeof DashboardReviewsRoute
  '/_dashboard/coupons': typeof DashboardCouponsRoute
  '/_dashboard/inquiries': typeof DashboardInquiriesRoute
  '/_dashboard/opd': typeof DashboardOpdRoute
  '/_dashboard/': typeof DashboardIndexRoute
}
export interface FileRouteTypes {
  fileRoutesByFullPath: FileRoutesByFullPath
  fullPaths:
    | '/'
    | '/login'
    | '/appointments'
    | '/blogs'
    | '/categories'
    | '/medical-records'
    | '/notifications'
    | '/orders'
    | '/patients'
    | '/payments'
    | '/prescriptions'
    | '/products'
    | '/settings'
    | '/slots'
    | '/faqs'
    | '/chatbot'
    | '/reviews'
    | '/coupons'
    | '/inquiries'
    | '/opd'
  fileRoutesByTo: FileRoutesByTo
  to:
    | '/login'
    | '/appointments'
    | '/blogs'
    | '/categories'
    | '/medical-records'
    | '/notifications'
    | '/orders'
    | '/patients'
    | '/payments'
    | '/prescriptions'
    | '/products'
    | '/settings'
    | '/slots'
    | '/faqs'
    | '/chatbot'
    | '/reviews'
    | '/coupons'
    | '/inquiries'
    | '/opd'
    | '/'
  id:
    | '__root__'
    | '/_dashboard'
    | '/login'
    | '/_dashboard/appointments'
    | '/_dashboard/blogs'
    | '/_dashboard/categories'
    | '/_dashboard/medical-records'
    | '/_dashboard/notifications'
    | '/_dashboard/orders'
    | '/_dashboard/patients'
    | '/_dashboard/payments'
    | '/_dashboard/prescriptions'
    | '/_dashboard/products'
    | '/_dashboard/settings'
    | '/_dashboard/slots'
    | '/_dashboard/faqs'
    | '/_dashboard/chatbot'
    | '/_dashboard/reviews'
    | '/_dashboard/coupons'
    | '/_dashboard/inquiries'
    | '/_dashboard/opd'
    | '/_dashboard/'
  fileRoutesById: FileRoutesById
}
export interface RootRouteChildren {
  DashboardRoute: typeof DashboardRouteWithChildren
  LoginRoute: typeof LoginRoute
}

declare module '@tanstack/react-router' {
  interface FileRoutesByPath {
    '/login': {
      id: '/login'
      path: '/login'
      fullPath: '/login'
      preLoaderRoute: typeof LoginRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/_dashboard': {
      id: '/_dashboard'
      path: ''
      fullPath: '/'
      preLoaderRoute: typeof DashboardRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/_dashboard/': {
      id: '/_dashboard/'
      path: '/'
      fullPath: '/'
      preLoaderRoute: typeof DashboardIndexRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/slots': {
      id: '/_dashboard/slots'
      path: '/slots'
      fullPath: '/slots'
      preLoaderRoute: typeof DashboardSlotsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/settings': {
      id: '/_dashboard/settings'
      path: '/settings'
      fullPath: '/settings'
      preLoaderRoute: typeof DashboardSettingsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/products': {
      id: '/_dashboard/products'
      path: '/products'
      fullPath: '/products'
      preLoaderRoute: typeof DashboardProductsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/prescriptions': {
      id: '/_dashboard/prescriptions'
      path: '/prescriptions'
      fullPath: '/prescriptions'
      preLoaderRoute: typeof DashboardPrescriptionsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/payments': {
      id: '/_dashboard/payments'
      path: '/payments'
      fullPath: '/payments'
      preLoaderRoute: typeof DashboardPaymentsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/patients': {
      id: '/_dashboard/patients'
      path: '/patients'
      fullPath: '/patients'
      preLoaderRoute: typeof DashboardPatientsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/orders': {
      id: '/_dashboard/orders'
      path: '/orders'
      fullPath: '/orders'
      preLoaderRoute: typeof DashboardOrdersRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/notifications': {
      id: '/_dashboard/notifications'
      path: '/notifications'
      fullPath: '/notifications'
      preLoaderRoute: typeof DashboardNotificationsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/medical-records': {
      id: '/_dashboard/medical-records'
      path: '/medical-records'
      fullPath: '/medical-records'
      preLoaderRoute: typeof DashboardMedicalRecordsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/categories': {
      id: '/_dashboard/categories'
      path: '/categories'
      fullPath: '/categories'
      preLoaderRoute: typeof DashboardCategoriesRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/blogs': {
      id: '/_dashboard/blogs'
      path: '/blogs'
      fullPath: '/blogs'
      preLoaderRoute: typeof DashboardBlogsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/appointments': {
      id: '/_dashboard/appointments'
      path: '/appointments'
      fullPath: '/appointments'
      preLoaderRoute: typeof DashboardAppointmentsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/faqs': {
      id: '/_dashboard/faqs'
      path: '/faqs'
      fullPath: '/faqs'
      preLoaderRoute: typeof DashboardFaqsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/chatbot': {
      id: '/_dashboard/chatbot'
      path: '/chatbot'
      fullPath: '/chatbot'
      preLoaderRoute: typeof DashboardChatbotRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/reviews': {
      id: '/_dashboard/reviews'
      path: '/reviews'
      fullPath: '/reviews'
      preLoaderRoute: typeof DashboardReviewsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/coupons': {
      id: '/_dashboard/coupons'
      path: '/coupons'
      fullPath: '/coupons'
      preLoaderRoute: typeof DashboardCouponsRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/inquiries': {
      id: '/_dashboard/inquiries'
      path: '/inquiries'
      fullPath: '/inquiries'
      preLoaderRoute: typeof DashboardInquiriesRouteImport
      parentRoute: typeof DashboardRoute
    }
    '/_dashboard/opd': {
      id: '/_dashboard/opd'
      path: '/opd'
      fullPath: '/opd'
      preLoaderRoute: typeof DashboardOpdRouteImport
      parentRoute: typeof DashboardRoute
    }
  }
}

interface DashboardRouteChildren {
  DashboardAppointmentsRoute: typeof DashboardAppointmentsRoute
  DashboardBlogsRoute: typeof DashboardBlogsRoute
  DashboardCategoriesRoute: typeof DashboardCategoriesRoute
  DashboardMedicalRecordsRoute: typeof DashboardMedicalRecordsRoute
  DashboardNotificationsRoute: typeof DashboardNotificationsRoute
  DashboardOrdersRoute: typeof DashboardOrdersRoute
  DashboardPatientsRoute: typeof DashboardPatientsRoute
  DashboardPaymentsRoute: typeof DashboardPaymentsRoute
  DashboardPrescriptionsRoute: typeof DashboardPrescriptionsRoute
  DashboardProductsRoute: typeof DashboardProductsRoute
  DashboardSettingsRoute: typeof DashboardSettingsRoute
  DashboardSlotsRoute: typeof DashboardSlotsRoute
  DashboardFaqsRoute: typeof DashboardFaqsRoute
  DashboardChatbotRoute: typeof DashboardChatbotRoute
  DashboardReviewsRoute: typeof DashboardReviewsRoute
  DashboardCouponsRoute: typeof DashboardCouponsRoute
  DashboardInquiriesRoute: typeof DashboardInquiriesRoute
  DashboardOpdRoute: typeof DashboardOpdRoute
  DashboardIndexRoute: typeof DashboardIndexRoute
}

const DashboardRouteChildren: DashboardRouteChildren = {
  DashboardAppointmentsRoute: DashboardAppointmentsRoute,
  DashboardBlogsRoute: DashboardBlogsRoute,
  DashboardCategoriesRoute: DashboardCategoriesRoute,
  DashboardMedicalRecordsRoute: DashboardMedicalRecordsRoute,
  DashboardNotificationsRoute: DashboardNotificationsRoute,
  DashboardOrdersRoute: DashboardOrdersRoute,
  DashboardPatientsRoute: DashboardPatientsRoute,
  DashboardPaymentsRoute: DashboardPaymentsRoute,
  DashboardPrescriptionsRoute: DashboardPrescriptionsRoute,
  DashboardProductsRoute: DashboardProductsRoute,
  DashboardSettingsRoute: DashboardSettingsRoute,
  DashboardSlotsRoute: DashboardSlotsRoute,
  DashboardFaqsRoute: DashboardFaqsRoute,
  DashboardChatbotRoute: DashboardChatbotRoute,
  DashboardReviewsRoute: DashboardReviewsRoute,
  DashboardCouponsRoute: DashboardCouponsRoute,
  DashboardInquiriesRoute: DashboardInquiriesRoute,
  DashboardOpdRoute: DashboardOpdRoute,
  DashboardIndexRoute: DashboardIndexRoute,
}

const DashboardRouteWithChildren = DashboardRoute._addFileChildren(
  DashboardRouteChildren,
)

const rootRouteChildren: RootRouteChildren = {
  DashboardRoute: DashboardRouteWithChildren,
  LoginRoute: LoginRoute,
}
export const routeTree = rootRouteImport
  ._addFileChildren(rootRouteChildren)
  ._addFileTypes<FileRouteTypes>()

import type { getRouter } from './router.tsx'
import type { startInstance } from './start.ts'
declare module '@tanstack/react-start' {
  interface Register {
    ssr: true
    router: Awaited<ReturnType<typeof getRouter>>
    config: Awaited<ReturnType<typeof startInstance.getOptions>>
  }
}
