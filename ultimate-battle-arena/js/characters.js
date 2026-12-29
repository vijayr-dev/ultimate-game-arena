export const CHARACTER_CONFIG = [
  {
    id: "nova",
    name: "NOVA",
    title: "THE SKYLINE STRIKER",
    theme: "#29a8ff",
    accent: "#8af5ff",
    appearance: { skin: "#bf805d", hair: "#192234", outfit: "#123b69", shirt: "#55d9ff", hairstyle: "spiked", jacket: true, visor: true, build: "athletic", emblem: "N" },
    sprites: {}
  },
  {
    id: "onyx",
    name: "ONYX",
    title: "THE IRON TEMPEST",
    theme: "#f34f65",
    accent: "#ffc36a",
    appearance: { skin: "#80523f", hair: "#17151c", outfit: "#4b2034", shirt: "#d84c58", hairstyle: "braided", jacket: true, beard: true, build: "power", emblem: "O" },
    sprites: {}
  }
];

export function getCharacter(id) {
  return CHARACTER_CONFIG.find(character => character.id === id) || CHARACTER_CONFIG[0];
}
