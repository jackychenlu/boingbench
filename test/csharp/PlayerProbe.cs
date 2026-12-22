// Runs BoingPlayer.cs against the stand-ins, with a flat floor at 0, and prints one full jump.
using System;
using System.Globalization;
using System.Reflection;
using UnityEngine;

public static class PlayerProbe
{
    public static void Main()
    {
        var rb = new Rigidbody2D { onFloor = true };
        var player = new BoingPlayer { body = rb, view = new Transform(), shakenCamera = new Transform() };
        void Call(string name) => typeof(BoingPlayer).GetMethod(name, BindingFlags.NonPublic | BindingFlags.Instance).Invoke(player, null);
        Call("Awake");
        // Say which branches were compiled, so the test knows that the switches arrived.
#if UNITY_6000_0_OR_NEWER
        Console.Write("UNITY_6000_0_OR_NEWER;");
#endif
#if ENABLE_INPUT_SYSTEM
        Console.Write("ENABLE_INPUT_SYSTEM;");
#endif
        Console.WriteLine();
        float x = 0f, y = 0f;
        for (int i = 0; i < 90; i++)
        {
#if ENABLE_INPUT_SYSTEM
            var keys = UnityEngine.InputSystem.Keyboard.current;
            keys.spaceKey.wasPressedThisFrame = i == 5; keys.spaceKey.isPressed = i >= 5; keys.rightArrowKey.isPressed = true;
#else
            Input.down = i == 5; Input.held = i >= 5; Input.axis = 1f;
#endif
            if (i == 12) player.boing.Hit();
            Call("Update"); Call("FixedUpdate");
            x += rb.Speed.x * Time.fixedDeltaTime;
            y += rb.Speed.y * Time.fixedDeltaTime;
            rb.onFloor = y <= 0f;
            if (rb.onFloor) y = 0f;
            Console.WriteLine(FormattableString.Invariant($"{x:F5} {y:F5} {player.view.localScale.y:F5} {player.shakenCamera.localPosition.x:F5}"));
        }
    }
}
