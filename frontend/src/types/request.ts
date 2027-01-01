export const categories = ['limpieza', 'restaurante', 'transporte', 'otro'] as const
export const priorities = ['baja', 'media', 'alta'] as const
export const statuses = ['pendiente', 'en_progreso', 'resuelta'] as const

export type Category = (typeof categories)[number]
export type Priority = (typeof priorities)[number]
export type Status = (typeof statuses)[number]

export interface RequestInput {
  guestName: string
  room: string
  description: string
  category: Category | ''
  priority: Priority | ''
  status: Status
}

export interface RequestRecord extends Omit<RequestInput, 'category' | 'priority'> {
  id: number
  category: Category
  priority: Priority
  createdAt: string
  updatedAt: string
}

export interface Filters {
  status: Status | ''
  category: Category | ''
}

export const categoryLabels: Record<Category, string> = {
  limpieza: 'Limpieza', restaurante: 'Restaurante', transporte: 'Transporte', otro: 'Otro',
}
export const priorityLabels: Record<Priority, string> = {
  baja: 'Baja', media: 'Media', alta: 'Alta',
}
export const statusLabels: Record<Status, string> = {
  pendiente: 'Pendiente', en_progreso: 'En progreso', resuelta: 'Resuelta',
}

export const emptyRequest = (): RequestInput => ({
  guestName: '', room: '', description: '', category: '', priority: '', status: 'pendiente',
})

export function requestToInput(request: RequestRecord): RequestInput {
  const { guestName, room, description, category, priority, status } = request
  return { guestName, room, description, category, priority, status }
}
