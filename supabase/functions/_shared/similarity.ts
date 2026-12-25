export function similarityInputError(title: unknown, description: unknown, categoryId: unknown): string {
  if (typeof title !== 'string' || title.trim().length < 5 || title.trim().length > 120) {
    return 'Enter a title between 5 and 120 characters.'
  }
  if (typeof description !== 'string' || description.trim().length < 10 || description.trim().length > 5000) {
    return 'Enter a description between 10 and 5000 characters.'
  }
  if (typeof categoryId !== 'string' || !/^[a-z][a-z0-9_]*$/.test(categoryId)) {
    return 'Select a valid category.'
  }
  return ''
}
