export function deadlineMessage(businessDays: number) {
  const dias = businessDays === 1 ? '1 dia útil' : `${businessDays} dias úteis`
  return `O acesso está bloqueado porque excedeu o prazo de finalização de ${dias}.`
}
