const legacyMemberName = 'Membro Teenman';

export function displayMemberName(name: string) {
  return name === legacyMemberName ? 'Membro Apollux' : name;
}
