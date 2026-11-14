/** Built-in instruction chip. The short label is UI; this text is sent to the agent. */
export const SCENE_3D_CHIP = { id: 'scene_3d', label: '3D' } as const;
export const SCENE_3D_INSTRUCTIONS = 'Контекст 3D: сначала прочитай src/app/scene-animation/OBJECT_STANDARD.md и инструкции выбранного компонента. Работай в компоненте и версии из актуального контекста запроса (componentPath). Подключи Three.js и редактор scene-animation. Храни описание сцены, свойства объектов и анимации в scene.json этой версии компонента. Следуй стандарту объектов и освобождай ресурсы при размонтировании.';
