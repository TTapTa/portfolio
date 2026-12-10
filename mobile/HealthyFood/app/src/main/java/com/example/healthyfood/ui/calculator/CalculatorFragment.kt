package com.example.healthyfood.ui.calculator

import androidx.fragment.app.viewModels
import android.os.Bundle
import androidx.fragment.app.Fragment
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import com.example.healthyfood.R
import com.example.healthyfood.databinding.FragmentCalculatorBinding

class CalculatorFragment : Fragment() {
    private var _binding: FragmentCalculatorBinding? = null
    private val binding get() = _binding!!

    override fun onCreateView(
        inflater: LayoutInflater, container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        _binding = FragmentCalculatorBinding.inflate(inflater, container, false)
        return binding.root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        binding.btnCalculate.setOnClickListener {
            val weight = binding.etWeight.text.toString().toDoubleOrNull()
            val height = binding.etHeight.text.toString().toDoubleOrNull()
            val age = binding.etAge.text.toString().toIntOrNull()
            val isMale = binding.rbMale.isChecked

            if (weight == null || height == null || age == null) {
                binding.tvResult.text = "Пожалуйста, заполните все поля"
                return@setOnClickListener
            }

            val bmr = if (isMale) {
                10 * weight + 6.25 * height - 5 * age + 5
            } else {
                10 * weight + 6.25 * height - 5 * age - 161
            }

            val activityFactor = when (binding.spActivity.selectedItemPosition) {
                0 -> 1.2   // сидячий
                1 -> 1.375 // лёгкая активность
                2 -> 1.55  // средняя
                3 -> 1.725 // высокая
                else -> 1.9 // очень высокая
            }

            val tdee = bmr * activityFactor

            binding.tvResult.text = String.format(
                "Ваш базовый обмен веществ (BMR): %.0f ккал\n" +
                        "Ваша суточная норма калорий (TDEE): %.0f ккал\n\n" +
                        "👉 Для похудения: %.0f ккал\n" +
                        "👉 Для набора массы: %.0f ккал\n" +
                        "👉 Для поддержания веса: %.0f ккал",
                bmr, tdee, tdee - 500, tdee + 300, tdee)

            binding.progressCalories.max = tdee.toInt()
            binding.progressCalories.progress = 0
            binding.tvProgressValue.text = "0 / ${tdee.toInt()} ккал"

            binding.btnUpdateCalories.setOnClickListener {
                val eatenCalories = binding.etCaloriesInput.text.toString().toIntOrNull()
                if (eatenCalories == null) {
                    binding.tvProgressValue.text = "Введите количество калорий"
                } else {
                    val progress = eatenCalories.coerceAtMost(tdee.toInt())
                    binding.progressCalories.progress = progress
                    binding.tvProgressValue.text = "$progress / ${tdee.toInt()} ккал"
                }
            }
        }
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
