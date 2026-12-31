export const photoPath = (org: string, photo: string) =>
  photo.startsWith("/catalog/") ? photo : "/api?id=" + org + "&image=" + photo;
