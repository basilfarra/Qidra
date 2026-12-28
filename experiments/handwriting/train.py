"""Trains a small network to read handwritten digits and counts how it confuses them.

The digits are the 70,000 of MADBase (AHDBase), written by 700 people in Egypt:
60,000 to learn from and 10,000, by other people, to test on. The four csv files come
from https://github.com/mloey/Arabic-Handwritten-Digits-Dataset. Only the counts are
kept in this repository, not the pictures.

    python train.py <folder with the four csv files>  >  confusion.json
"""
import json
import sys

import jax
import jax.numpy as jnp
import numpy as np

EPOCHS, BATCH, RATE = 5, 128, 1e-3


def load(folder, part, size):
    pictures = np.loadtxt(f"{folder}/csv{part}Images{size[0]}.csv", delimiter=",", dtype=np.uint8)
    labels = np.loadtxt(f"{folder}/csv{part}Label{size[1]}.csv", delimiter=",", dtype=np.int32)
    return pictures.reshape(-1, 28, 28, 1).astype(np.float32) / 255, labels


def start(key):
    shapes = {"conv1": (3, 3, 1, 16), "conv2": (3, 3, 16, 32), "hidden": (7 * 7 * 32, 128), "out": (128, 10)}
    net = {}
    for name, shape in shapes.items():
        key, use = jax.random.split(key)
        net[name] = jax.random.normal(use, shape) * np.sqrt(2 / np.prod(shape[:-1]))
        net[name + "_bias"] = jnp.zeros(shape[-1])
    return net


def pool(x):
    return jax.lax.reduce_window(x, -jnp.inf, jax.lax.max, (1, 2, 2, 1), (1, 2, 2, 1), "VALID")


def read(net, x):
    for name in ("conv1", "conv2"):
        x = jax.lax.conv_general_dilated(x, net[name], (1, 1), "SAME", dimension_numbers=("NHWC", "HWIO", "NHWC"))
        x = pool(jax.nn.relu(x + net[name + "_bias"]))
    x = jax.nn.relu(x.reshape(len(x), -1) @ net["hidden"] + net["hidden_bias"])
    return x @ net["out"] + net["out_bias"]


def loss(net, x, y):
    return -jnp.mean(jax.nn.log_softmax(read(net, x))[jnp.arange(len(y)), y])


@jax.jit
def step(net, m, v, t, x, y):  # Adam
    slope = jax.grad(loss)(net, x, y)
    m = jax.tree.map(lambda a, g: 0.9 * a + 0.1 * g, m, slope)
    v = jax.tree.map(lambda a, g: 0.999 * a + 0.001 * g * g, v, slope)
    move = lambda w, a, b: w - RATE * (a / (1 - 0.9**t)) / (jnp.sqrt(b / (1 - 0.999**t)) + 1e-8)
    return jax.tree.map(move, net, m, v), m, v


def main(folder):
    x, y = load(folder, "Train", (" 60k x 784", " 60k x 1"))
    test_x, test_y = load(folder, "Test", ("", " 10k x 1"))
    net = start(jax.random.key(0))
    m = v = jax.tree.map(jnp.zeros_like, net)
    order, t = np.random.default_rng(0), 0
    for epoch in range(EPOCHS):
        for rows in np.array_split(order.permutation(len(x)), len(x) // BATCH):
            t += 1
            net, m, v = step(net, m, v, t, x[rows], y[rows])
    guess = np.concatenate([np.argmax(read(net, part), axis=1) for part in np.array_split(test_x, 20)])
    counts = np.zeros((10, 10), int)
    np.add.at(counts, (test_y, guess), 1)
    print(json.dumps({"read_correctly": int(np.trace(counts)), "digits": len(test_y), "counts": counts.tolist()}))


if __name__ == "__main__":
    main(sys.argv[1])
